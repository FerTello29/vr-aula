// Botones 3D sobre la mesa: se pulsan con el ratón, el índice (manos) o el mando.
import * as THREE from 'three';

class Boton3D {
  constructor(texto, color, alPulsar) {
    this.alPulsar = alPulsar;
    this.habilitado = true;
    this.ultimo = 0;
    this.grupo = new THREE.Group();
    this.base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.08), new THREE.MeshStandardMaterial({ color: 0x2f3640 }));
    this.tapa = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.065), new THREE.MeshStandardMaterial({ color }));
    this.tapa.position.y = 0.018;
    this.canvas = document.createElement('canvas'); this.canvas.width = 256; this.canvas.height = 96;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.rotulo = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.0525), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true }));
    this.rotulo.rotation.x = -Math.PI / 2; this.rotulo.position.y = 0.0285;
    this.grupo.add(this.base, this.tapa, this.rotulo);
    this.setTexto(texto);
  }

  setTexto(texto) {
    const x = this.canvas.getContext('2d');
    x.clearRect(0, 0, 256, 96);
    x.fillStyle = '#fff'; x.font = 'bold 40px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(texto, 128, 50);
    this.tex.needsUpdate = true;
  }

  setHabilitado(v) { this.habilitado = v; this.tapa.material.opacity = v ? 1 : 0.35; this.tapa.material.transparent = !v; }

  pulsar() {
    const ahora = performance.now();
    if (!this.habilitado || ahora - this.ultimo < 1200) return false;
    this.ultimo = ahora;
    this.tapa.position.y = 0.008; setTimeout(() => { this.tapa.position.y = 0.018; }, 180);
    this.alPulsar();
    return true;
  }
}

export class Botones {
  constructor(scene) { this.scene = scene; this.lista = []; }

  crear(texto, color, posicion, alPulsar) {
    const b = new Boton3D(texto, color, alPulsar);
    b.grupo.position.copy(posicion);
    this.scene.add(b.grupo);
    this.lista.push(b);
    return b;
  }

  intersecar(raycaster) {
    for (const b of this.lista) if (raycaster.intersectObject(b.grupo, true).length) return b;
    return null;
  }

  tocar(punto) {
    for (const b of this.lista) {
      const c = b.tapa.getWorldPosition(new THREE.Vector3());
      if (Math.abs(punto.x - c.x) < 0.075 && Math.abs(punto.z - c.z) < 0.04 && punto.y - c.y < 0.02 && punto.y - c.y > -0.03) return b.pulsar();
    }
    return false;
  }
}
