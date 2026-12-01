// Agarre común (ratón, mandos y pinza de mano): la pieza sujetada es cinemática y sigue
// un objetivo; al soltar vuelve a ser dinámica con la velocidad del movimiento.
import * as THREE from 'three';
import { CANNON } from '../fisica.js';

export class Agarre {
  constructor(piezas) {
    this.piezas = piezas;
    this.activos = new Map(); // fuente -> {pieza, offsetPos, offsetRot, historial}
  }

  masCercana(punto, radio, excluir = null) {
    let mejor = null, dMin = radio;
    for (const p of this.piezas.lista) {
      if (p.bloqueada || p.sujetada || p === excluir) continue;
      const d = punto.distanceTo(p.mesh.position);
      if (d < dMin) { dMin = d; mejor = p; }
    }
    return mejor;
  }

  /** @param fuente identificador (p. ej. 'raton', controller) @param pose {position, quaternion} */
  tomar(fuente, pieza, pose) {
    if (!pieza || pieza.bloqueada || pieza.sujetada) return false;
    pieza.sujetada = true;
    const b = pieza.body;
    b.type = CANNON.Body.KINEMATIC;
    b.velocity.setZero(); b.angularVelocity.setZero();
    const invRot = pose.quaternion.clone().invert();
    const offsetPos = pieza.mesh.position.clone().sub(pose.position).applyQuaternion(invRot);
    const offsetRot = invRot.multiply(pieza.mesh.quaternion.clone());
    this.activos.set(fuente, { pieza, offsetPos, offsetRot, historial: [] });
    return true;
  }

  mover(fuente, pose, t = performance.now()) {
    const a = this.activos.get(fuente); if (!a) return;
    const pos = a.offsetPos.clone().applyQuaternion(pose.quaternion).add(pose.position);
    const rot = pose.quaternion.clone().multiply(a.offsetRot);
    const b = a.pieza.body;
    b.position.set(pos.x, pos.y, pos.z);
    b.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    a.historial.push({ t, p: pos });
    while (a.historial.length > 6) a.historial.shift();
  }

  soltar(fuente) {
    const a = this.activos.get(fuente); if (!a) return null;
    this.activos.delete(fuente);
    const { pieza, historial } = a;
    const b = pieza.body;
    b.type = CANNON.Body.DYNAMIC;
    b.updateMassProperties();
    if (historial.length >= 2) {
      const i = historial[0], f = historial[historial.length - 1];
      const dt = Math.max(0.016, (f.t - i.t) / 1000);
      const v = f.p.clone().sub(i.p).divideScalar(dt).clampLength(0, 1.5); // evita lanzamientos accidentales al soltar
      b.velocity.set(v.x, v.y, v.z);
    }
    b.wakeUp();
    pieza.sujetada = false;
    return pieza;
  }

  soltarTodo() { for (const f of [...this.activos.keys()]) this.soltar(f); }
  sujeta(fuente) { return this.activos.get(fuente)?.pieza ?? null; }
}

export const poseDe = (obj) => ({
  position: obj.getWorldPosition(new THREE.Vector3()),
  quaternion: obj.getWorldQuaternion(new THREE.Quaternion()),
});
