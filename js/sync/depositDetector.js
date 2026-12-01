// Detecta un depósito físico ESTABLE: la pieza está soltada, dentro de un recipiente y
// casi en reposo durante `estableMs`. Dispara una sola vez por entrada al recipiente.
// No depende de una biblioteca física concreta: se inyectan funciones adaptadoras.

export class DepositDetector {
  /**
   * @param {object} opts
   * @param {Array<{id:number, contiene:(pos:{x:number,y:number,z:number})=>boolean}>} opts.contenedores
   * @param {(obj:any)=>{x:number,y:number,z:number}} opts.posicion   p.ej. obj => obj.getWorldPosition(v)
   * @param {(obj:any)=>number} opts.velocidad   módulo de la velocidad lineal (m/s) del cuerpo físico
   * @param {(obj:any)=>boolean} opts.sujetado    true mientras la pinza/mano lo sostiene
   * @param {(obj:any, idContenedor:number)=>void} opts.onDeposito
   * @param {number} [opts.umbralVelocidad=0.05]
   * @param {number} [opts.estableMs=400]
   */
  constructor({ contenedores, posicion, velocidad, sujetado, onDeposito, umbralVelocidad = 0.05, estableMs = 400 }) {
    Object.assign(this, { contenedores, posicion, velocidad, sujetado, onDeposito, umbralVelocidad, estableMs });
    this.estado = new Map(); // obj -> {contenedor, desde, disparado}
  }

  /** Llamar en el bucle de render (renderer.setAnimationLoop). `ahora` en ms. */
  actualizar(objetos, ahora = performance.now()) {
    for (const obj of objetos) {
      const pos = this.posicion(obj);
      const dentro = this.contenedores.find((c) => c.contiene(pos))?.id ?? null;
      let st = this.estado.get(obj);
      if (!st || st.contenedor !== dentro) {
        // Cambió de recipiente o salió: se rearma la detección.
        st = { contenedor: dentro, desde: null, disparado: false };
        this.estado.set(obj, st);
      }
      if (dentro === null || st.disparado) continue;
      const quieto = !this.sujetado(obj) && this.velocidad(obj) < this.umbralVelocidad;
      if (!quieto) { st.desde = null; continue; }
      st.desde ??= ahora;
      if (ahora - st.desde >= this.estableMs) {
        st.disparado = true; // un único envío por depósito; no se envía cada frame
        this.onDeposito(obj, dentro);
      }
    }
  }

  /** Helper para Three.js: recipiente a partir de un Box3 en coordenadas de mundo. */
  static desdeBox3(id, box3, margenY = 0.15) {
    return {
      id,
      contiene: (p) => p.x >= box3.min.x && p.x <= box3.max.x && p.z >= box3.min.z && p.z <= box3.max.z
        && p.y >= box3.min.y - 0.02 && p.y <= box3.max.y + margenY,
    };
  }
}
