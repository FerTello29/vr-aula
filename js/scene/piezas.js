// 20 piezas físicas: ESF-01…05, CUB-01…05, PIR-01…05, HEX-01…05.
import * as THREE from 'three';
import { CANNON } from '../fisica.js';
import { COLORES, ESCENA } from '../config.js';
import { CODIGOS } from '../sync/config.js';

function forma(prefijo, s) {
  const r = s / 2;
  switch (prefijo) {
    case 'ESF': return { geo: new THREE.SphereGeometry(r, 24, 16), shape: new CANNON.Sphere(r), masa: 0.08 };
    case 'CUB': return { geo: new THREE.BoxGeometry(s * 0.9, s * 0.9, s * 0.9), shape: new CANNON.Box(new CANNON.Vec3(s * 0.45, s * 0.45, s * 0.45)), masa: 0.1 };
    case 'PIR': return { geo: new THREE.ConeGeometry(r * 1.15, s, 4), shape: new CANNON.Cylinder(0.003, r * 1.15, s, 4), masa: 0.07 };
    case 'HEX': return { geo: new THREE.CylinderGeometry(r, r, s * 0.95, 6), shape: new CANNON.Cylinder(r, r, s * 0.95, 6), masa: 0.09 };
    default: throw new Error(prefijo);
  }
}

function etiqueta(codigo) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 48;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(0, 0, 128, 48);
  x.fillStyle = '#fff'; x.font = 'bold 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(codigo, 64, 25);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
  sp.scale.set(0.06, 0.0225, 1);
  return sp;
}

export class Piezas {
  constructor(scene, fisica, alturaMesa) {
    this.lista = [];
    const s = ESCENA.pieza;
    const { z } = ESCENA.mesa;
    // Posiciones en cuadrícula (4 filas × 5 columnas) a la izquierda, mezcladas.
    const huecos = [];
    for (let f = 0; f < 4; f++) for (let c = 0; c < 5; c++) huecos.push([-0.88 + c * 0.13, z - 0.2 + f * 0.13]);
    const orden = CODIGOS.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % 20) - ((b * 7 + 3) % 20)); // mezcla fija
    CODIGOS.forEach((codigo, i) => {
      const prefijo = codigo.slice(0, 3);
      const { geo, shape, masa } = forma(prefijo, s);
      const mat = new THREE.MeshStandardMaterial({ color: COLORES[prefijo], roughness: 0.45, metalness: 0.05 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = codigo;
      const lbl = etiqueta(codigo); lbl.position.y = s * 0.95; mesh.add(lbl);
      const [x, pz] = huecos[orden[i]];
      const inicio = new CANNON.Vec3(x, alturaMesa + s * 0.6, pz);
      const body = new CANNON.Body({ mass: masa, shape, material: fisica.matPieza, position: inicio.clone(),
        linearDamping: 0.05, angularDamping: 0.2, sleepSpeedLimit: 0.05, sleepTimeLimit: 0.5 });
      fisica.world.addBody(body);
      fisica.enlazar(mesh, body);
      scene.add(mesh);
      const pieza = { codigo, prefijo, mesh, body, inicio, sujetada: false, bloqueada: false };
      mesh.userData.pieza = pieza;
      this.lista.push(pieza);
    });
    this.alturaMesa = alturaMesa;
  }

  porCodigo(codigo) { return this.lista.find((p) => p.codigo === codigo); }

  /** Estado visual: pendiente (amarillo), acertada (verde), error (rojo breve). */
  marcar(pieza, estado) {
    const m = pieza.mesh.material;
    clearTimeout(pieza.timerColor);
    const colores = { pendiente: [0xffd54a, 0.55], acierto: [0x2ecc71, 0.5], error: [0xff2d2d, 0.8], normal: [0x000000, 0] };
    const [c, i] = colores[estado] ?? colores.normal;
    m.emissive.setHex(c); m.emissiveIntensity = i;
    if (estado === 'error') pieza.timerColor = setTimeout(() => this.marcar(pieza, 'normal'), 1200);
  }

  reiniciar() {
    for (const p of this.lista) {
      p.sujetada = false; p.bloqueada = false;
      p.body.type = CANNON.Body.DYNAMIC;
      p.body.position.copy(p.inicio);
      p.body.quaternion.set(0, 0, 0, 1);
      p.body.velocity.setZero(); p.body.angularVelocity.setZero();
      p.body.wakeUp();
      this.marcar(p, 'normal');
    }
  }
}
