// Panel de score dentro de la escena (CanvasTexture), visible en VR y escritorio.
import * as THREE from 'three';

const TEXTO_SYNC = {
  sin_sesion: ['Pulse INICIAR', '#9aa5b1'],
  sincronizado: ['Sincronizado', '#2ecc71'],
  pendiente: ['Pendiente de confirmar', '#f1c40f'],
  reintentando: ['Sin red: reintentando (no confirmado)', '#e67e22'],
  sesion_perdida: ['Sesión perdida: pulse REINICIAR', '#e74c3c'],
  cerrado: ['Intento cerrado', '#9aa5b1'],
};
const NOMBRES = { 1: 'Esferas', 2: 'Cubos', 3: 'Pirámides', 4: 'Prismas hex.' };

export class PanelScore {
  constructor(scene, posicion) {
    this.c = document.createElement('canvas'); this.c.width = 1024; this.c.height = 512;
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshBasicMaterial({ map: this.tex }));
    this.mesh.position.copy(posicion);
    // Halo azulado de la proyección sobre el pizarrón (como el proyector real del aula)
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.84), new THREE.MeshBasicMaterial({ color: 0x9aa8ff, transparent: true, opacity: 0.35 }));
    halo.position.z = -0.004; this.mesh.add(halo);
    scene.add(this.mesh);
    this.mensaje = '';
    this.score = null;
  }

  setMensaje(m) { this.mensaje = m; this.dibujar(); }

  actualizar(score) { this.score = score; this.dibujar(); }

  dibujar() {
    const s = this.score ?? { aciertos: 0, errores: 0, total: 20, porContenedor: { 1: 0, 2: 0, 3: 0, 4: 0 }, estadoSync: 'sin_sesion' };
    const x = this.c.getContext('2d');
    x.fillStyle = '#17202a'; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = '#fff'; x.font = 'bold 44px system-ui, sans-serif'; x.textBaseline = 'top';
    x.fillText(`Clasificación · Intento ${s.idIntento ? '#' + s.idIntento : '—'}`, 36, 26);
    x.font = 'bold 96px system-ui, sans-serif';
    x.fillText(`${s.aciertos}/${s.total}`, 36, 96);
    x.font = '40px system-ui, sans-serif'; x.fillStyle = '#ff8a80';
    x.fillText(`Errores: ${s.errores}`, 36, 210);
    const intentos = s.aciertos + s.errores;
    x.fillStyle = '#d5dbdb'; x.fillText(`Precisión: ${intentos ? ((100 * s.aciertos) / intentos).toFixed(1) : '0.0'} %`, 36, 260);
    for (let id = 1; id <= 4; id++) {
      const y = 100 + (id - 1) * 64, v = s.porContenedor?.[id] ?? 0;
      x.fillStyle = '#d5dbdb'; x.font = '32px system-ui, sans-serif'; x.fillText(`${id} ${NOMBRES[id]}`, 470, y);
      x.fillStyle = '#34495e'; x.fillRect(780, y + 4, 200, 30);
      x.fillStyle = v >= 5 ? '#2ecc71' : '#3498db'; x.fillRect(780, y + 4, 40 * v, 30);
      x.fillStyle = '#fff'; x.fillText(`${v}/5`, 900, y);
    }
    const [txt, col] = TEXTO_SYNC[s.estadoSync] ?? [s.estadoSync, '#fff'];
    x.fillStyle = col; x.font = 'bold 36px system-ui, sans-serif';
    x.fillText(`● ${txt}${s.pendientes ? ` (${s.pendientes})` : ''}`, 36, 340);
    if (s.estadoIntento === 'FINALIZADO') { x.fillStyle = '#2ecc71'; x.fillText('¡Intento FINALIZADO y registrado!', 36, 392); }
    if (this.mensaje) { x.fillStyle = '#f7dc6f'; x.font = '30px system-ui, sans-serif'; x.fillText(this.mensaje, 36, 450); }
    this.tex.needsUpdate = true;
  }
}
