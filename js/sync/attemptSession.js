// Sesión de intento: cola serializada de clasificaciones confirmadas, idempotencia por UUID,
// reintento con espera creciente y score basado SOLO en respuestas del servidor.
import { apiAula, HttpError } from './apiClient.js';
import { CODIGOS, SYNC_CONFIG } from './config.js';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export const ESTADO_SYNC = Object.freeze({
  SIN_SESION: 'sin_sesion',     // aún no hay intento confirmado
  SINCRONIZADO: 'sincronizado',
  PENDIENTE: 'pendiente',       // hay depósitos sin confirmar
  REINTENTANDO: 'reintentando', // error de red: se conserva la cola en memoria
  SESION_PERDIDA: 'sesion_perdida',
  CERRADO: 'cerrado',
});

export class AttemptSession extends EventTarget {
  constructor(api = apiAula) {
    super();
    this.api = api;
    this.#reset();
  }

  #reset() {
    this.idIntento = null;
    this.token = null;                 // solo memoria
    this.estadoIntento = null;         // EN_CURSO | FINALIZADO | CANCELADO
    this.cola = [];                    // [{codigo, idContenedor, clave, intentos}]
    this.procesando = false;
    this.aciertos = 0;
    this.errores = 0;
    this.eventosContados = new Set();  // id_evento ya sumados (evita doble conteo)
    this.confirmados = new Set();      // códigos acertados según el servidor
    this.enVuelo = new Set();          // códigos con depósito en cola
    this.porContenedor = { 1: 0, 2: 0, 3: 0, 4: 0 };
    this.estadoSync = ESTADO_SYNC.SIN_SESION;
    this.ultimoError = null;
    this.creando = null;
  }

  // ---------- ciclo de vida ----------
  /** POST /intentos. Reintenta con espera creciente hasta obtener ID confirmado. */
  async iniciar() {
    if (this.creando) return this.creando;
    this.creando = (async () => {
      let intento = 0;
      for (;;) {
        try {
          const { id_intento, token } = await this.api.crearIntento();
          this.idIntento = id_intento;
          this.token = token;
          this.estadoIntento = 'EN_CURSO';
          this.#setSync(this.cola.length ? ESTADO_SYNC.PENDIENTE : ESTADO_SYNC.SINCRONIZADO);
          this.#emitir('iniciado', { idIntento: id_intento });
          this.#procesar();
          return id_intento;
        } catch (err) {
          if (!(err instanceof HttpError) || !err.reintentable) { this.#fallo(err); throw err; }
          this.#setSync(ESTADO_SYNC.REINTENTANDO, err.message);
          await esperar(this.#backoff(intento++));
        }
      }
    })();
    try { return await this.creando; } finally { this.creando = null; }
  }

  get hayPendientes() { return this.cola.length > 0 || this.procesando || !!this.creando; }
  get activo() { return this.estadoIntento === 'EN_CURSO'; }

  /** Bloquea el reinicio hasta resolver solicitudes pendientes; cancela si sigue activo y crea otro intento. */
  async reiniciar({ timeoutMs = 15000 } = {}) {
    const limite = Date.now() + timeoutMs;
    while (this.hayPendientes && Date.now() < limite && this.estadoSync !== ESTADO_SYNC.SESION_PERDIDA) await esperar(100);
    if (this.hayPendientes && this.estadoSync !== ESTADO_SYNC.SESION_PERDIDA) {
      throw new Error('Hay depósitos sin confirmar; espere a que se sincronicen antes de reiniciar');
    }
    await this.cancelar();
    this.#reset();
    this.#emitir('score', this.score());
    return this.iniciar();
  }

  async cancelar({ keepalive = false } = {}) {
    if (!this.idIntento || !this.activo) return null;
    try {
      const resumen = await this.api.cancelar(this.idIntento, this.token, keepalive);
      this.estadoIntento = 'CANCELADO';
      this.#setSync(ESTADO_SYNC.CERRADO);
      this.#emitir('cancelado', resumen);
      return resumen;
    } catch (err) {
      this.ultimoError = err;
      this.#emitir('error', err);
      return null;
    }
  }

  /** Cancelación best-effort al abandonar la página (fetch keepalive). */
  instalarCancelacionAlSalir() {
    window.addEventListener('pagehide', () => {
      if (this.activo && this.idIntento) this.api.cancelar(this.idIntento, this.token, true).catch(() => {});
    });
  }

  // ---------- clasificación ----------
  /**
   * Llamar UNA vez cuando la pieza se suelta y queda estable dentro de un recipiente.
   * Devuelve false si se ignora (ya acertada, ya en cola o intento cerrado).
   */
  depositar(codigo, idContenedor) {
    if (!CODIGOS.includes(codigo) || ![1, 2, 3, 4].includes(idContenedor)) return false;
    if (this.estadoIntento && !this.activo) return false;
    if (this.confirmados.has(codigo) || this.enVuelo.has(codigo)) return false;
    const clave = crypto.randomUUID(); // se conserva en todos los reintentos
    this.cola.push({ codigo, idContenedor, clave, intentos: 0 });
    this.enVuelo.add(codigo);
    this.#setSync(ESTADO_SYNC.PENDIENTE);
    this.#emitir('pendiente', { codigo, idContenedor });
    this.#procesar();
    return true;
  }

  esperaConfirmacion(codigo) { return this.enVuelo.has(codigo); }
  estaAcertado(codigo) { return this.confirmados.has(codigo); }

  score() {
    return {
      idIntento: this.idIntento, aciertos: this.aciertos, errores: this.errores,
      total: SYNC_CONFIG.TOTAL_OBJETOS, pendientes: this.cola.length, porContenedor: { ...this.porContenedor },
      estadoSync: this.estadoSync, estadoIntento: this.estadoIntento,
    };
  }

  // ---------- cola serializada ----------
  async #procesar() {
    if (this.procesando || !this.idIntento) return;
    this.procesando = true;
    try {
      while (this.cola.length && this.activo) {
        const item = this.cola[0];
        try {
          const ev = await this.api.registrar(this.idIntento, this.token, item.codigo, item.idContenedor, item.clave);
          this.cola.shift();
          this.enVuelo.delete(item.codigo);
          this.#aplicarEvento(ev, item);
        } catch (err) {
          if (err instanceof HttpError && err.reintentable) {
            this.#setSync(ESTADO_SYNC.REINTENTANDO, `${err.message}; reintentando sin confirmar almacenamiento`);
            await esperar(this.#backoff(item.intentos++));
            continue; // mismo UUID
          }
          this.cola.shift();
          this.enVuelo.delete(item.codigo);
          if (err instanceof HttpError && err.code === 'OBJETO_YA_CLASIFICADO') {
            // El servidor ya tiene el acierto: se resincroniza el score con datos confirmados.
            this.confirmados.add(item.codigo);
            await this.#resincronizar();
          } else if (err instanceof HttpError && [401, 403, 404].includes(err.status)) {
            this.#fallo(err);
            return;
          } else if (err instanceof HttpError && err.code === 'INTENTO_CERRADO') {
            this.estadoIntento = 'CERRADO';
            this.#setSync(ESTADO_SYNC.CERRADO, err.message);
            return;
          } else {
            this.ultimoError = err;
            this.#emitir('rechazado', { item, error: err });
          }
        }
      }
    } finally {
      this.procesando = false;
    }
    if (this.activo) this.#setSync(this.cola.length ? ESTADO_SYNC.PENDIENTE : ESTADO_SYNC.SINCRONIZADO);
    if (this.activo && this.aciertos >= SYNC_CONFIG.TOTAL_OBJETOS && !this.cola.length) await this.#finalizar();
  }

  #aplicarEvento(ev, item) {
    if (!this.eventosContados.has(ev.id_evento)) {
      this.eventosContados.add(ev.id_evento);
      if (ev.es_correcto) {
        this.aciertos += 1;
        this.porContenedor[item.idContenedor] += 1;
        this.confirmados.add(item.codigo);
      } else {
        this.errores += 1;
      }
    }
    this.#emitir('confirmado', { evento: ev, codigo: item.codigo, correcto: !!ev.es_correcto });
    this.#emitir('score', this.score());
  }

  async #resincronizar() {
    try {
      const d = await this.api.dashboard(this.idIntento);
      this.aciertos = d.resumen.aciertos;
      this.errores = d.resumen.errores;
      for (const c of d.contenedores) this.porContenedor[c.id_contenedor] = c.aciertos;
      this.#emitir('score', this.score());
    } catch { /* se mantiene el último dato confirmado */ }
  }

  async #finalizar() {
    let intento = 0;
    for (;;) {
      try {
        const resumen = await this.api.finalizar(this.idIntento, this.token);
        this.estadoIntento = 'FINALIZADO';
        this.#setSync(ESTADO_SYNC.CERRADO);
        this.#emitir('finalizado', resumen);
        return resumen;
      } catch (err) {
        if (err instanceof HttpError && err.reintentable && intento < 8) {
          this.#setSync(ESTADO_SYNC.REINTENTANDO, err.message);
          await esperar(this.#backoff(intento++));
          continue;
        }
        this.ultimoError = err;
        this.#emitir('error', err);
        return null;
      }
    }
  }

  // ---------- utilidades ----------
  #backoff(n) {
    const exp = Math.min(SYNC_CONFIG.REINTENTO_MAX_MS, SYNC_CONFIG.REINTENTO_BASE_MS * 2 ** n);
    return exp / 2 + Math.random() * (exp / 2);
  }

  #fallo(err) {
    this.ultimoError = err;
    this.#setSync(ESTADO_SYNC.SESION_PERDIDA, err.message);
    this.#emitir('sesionPerdida', err);
  }

  #setSync(estado, detalle = '') {
    this.estadoSync = estado;
    this.#emitir('sync', { estado, detalle, pendientes: this.cola.length });
  }

  #emitir(tipo, detail) {
    this.dispatchEvent(new CustomEvent(tipo, { detail }));
  }
}
