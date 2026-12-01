// Indicador opcional en DOM (fuera de VR) y texto para un panel 3D/CanvasTexture dentro de VR.
import { ESTADO_SYNC } from './attemptSession.js';

const TEXTOS = {
  [ESTADO_SYNC.SIN_SESION]: 'Sin intento: pulse Iniciar',
  [ESTADO_SYNC.SINCRONIZADO]: 'Sincronizado',
  [ESTADO_SYNC.PENDIENTE]: 'Pendiente de confirmar',
  [ESTADO_SYNC.REINTENTANDO]: 'Sin conexión: reintentando (no confirmado)',
  [ESTADO_SYNC.SESION_PERDIDA]: 'Sesión perdida: reinicie el intento',
  [ESTADO_SYNC.CERRADO]: 'Intento cerrado',
};

export function textoScore(s) {
  const linea1 = `Intento ${s.idIntento ? '#' + s.idIntento : '—'}  ·  ${s.aciertos}/${s.total}  ·  Errores ${s.errores}`;
  const linea2 = `${TEXTOS[s.estadoSync] ?? s.estadoSync}${s.pendientes ? ` (${s.pendientes})` : ''}`;
  return [linea1, linea2];
}

/** Conecta la sesión a un elemento DOM (textContent) y/o a un callback para el panel VR. */
export function conectarHud(sesion, { elemento = null, onTexto = null } = {}) {
  const pintar = () => {
    const lineas = textoScore(sesion.score());
    if (elemento) elemento.textContent = lineas.join(' — ');
    onTexto?.(lineas);
  };
  for (const ev of ['score', 'sync', 'iniciado', 'finalizado', 'cancelado', 'sesionPerdida']) sesion.addEventListener(ev, pintar);
  pintar();
}
