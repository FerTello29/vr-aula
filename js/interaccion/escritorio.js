// Modo escritorio/móvil (sin visor): arrastrar piezas con ratón o dedo sobre un plano
// horizontal por encima de la mesa; soltar las deja caer con física real.
import * as THREE from 'three';

export class InteraccionEscritorio {
  constructor({ renderer, camera, agarre, piezas, botones, alturaMesa }) {
    Object.assign(this, { renderer, camera, agarre, piezas, botones });
    this.ray = new THREE.Raycaster();
    this.ptr = new THREE.Vector2();
    this.plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(alturaMesa + 0.18));
    this.quat = new THREE.Quaternion();
    const el = renderer.domElement;
    el.addEventListener('pointerdown', (e) => this.#abajo(e));
    el.addEventListener('pointermove', (e) => this.#mover(e));
    el.addEventListener('pointerup', () => this.#arriba());
    el.addEventListener('pointercancel', () => this.#arriba());
    el.addEventListener('wheel', (e) => { // rueda: subir/bajar la pieza
      if (!this.agarre.sujeta('raton')) return;
      e.preventDefault();
      this.plano.constant = THREE.MathUtils.clamp(this.plano.constant + Math.sign(e.deltaY) * 0.02, -(alturaMesa + 0.45), -(alturaMesa + 0.06));
    }, { passive: false });
  }

  #rayo(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.camera);
  }

  #abajo(e) {
    if (this.renderer.xr.isPresenting) return;
    this.#rayo(e);
    const boton = this.botones.intersecar(this.ray);
    if (boton) { boton.pulsar(); return; }
    const hits = this.ray.intersectObjects(this.piezas.lista.map((p) => p.mesh), false);
    const pieza = hits[0]?.object.userData.pieza;
    if (!pieza || pieza.bloqueada) return;
    this.renderer.domElement.setPointerCapture?.(e.pointerId);
    const destino = this.ray.ray.intersectPlane(this.plano, new THREE.Vector3()) ?? pieza.mesh.position.clone();
    this.agarre.tomar('raton', pieza, { position: destino, quaternion: this.quat });
    // Centrar la pieza en el puntero
    this.agarre.activos.get('raton').offsetPos.set(0, 0, 0);
    this.agarre.mover('raton', { position: destino, quaternion: this.quat });
  }

  #mover(e) {
    if (!this.agarre.sujeta('raton')) return;
    this.#rayo(e);
    const p = this.ray.ray.intersectPlane(this.plano, new THREE.Vector3());
    if (p) this.agarre.mover('raton', { position: p, quaternion: this.quat });
  }

  #arriba() { this.agarre.soltar('raton'); }
}
