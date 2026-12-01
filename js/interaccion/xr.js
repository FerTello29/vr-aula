// WebXR (Meta Quest 3): mandos (gatillo o grip) y seguimiento de manos (pinza índice-pulgar).
// Con manos, el navegador emite select al pellizcar; el punto de agarre es el punto medio
// entre las puntas del pulgar y el índice.
import * as THREE from 'three';
import { XRHandModelFactory } from '../../vendor/three/jsm/webxr/XRHandModelFactory.js';
import { poseDe } from './agarre.js';

const RADIO_MANO = 0.06;
const RADIO_MANDO = 0.09;

export class InteraccionXR {
  constructor({ renderer, scene, rig, agarre, botones }) {
    Object.assign(this, { renderer, agarre, botones });
    this.fuentes = [];
    const fabricaManos = new XRHandModelFactory();
    for (let i = 0; i < 2; i++) {
      const ctrl = renderer.xr.getController(i);
      const grip = renderer.xr.getControllerGrip(i);
      const mano = renderer.xr.getHand(i);
      mano.add(fabricaManos.createHandModel(mano, 'boxes')); // primitivas locales, sin descargas
      const marcador = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: 0x66ccff }));
      grip.add(marcador);
      rig.add(ctrl, grip, mano);
      const f = { ctrl, grip, mano, marcador, esMano: false, inputSource: null };
      ctrl.addEventListener('connected', (e) => {
        f.inputSource = e.data; f.esMano = !!e.data.hand; marcador.visible = !f.esMano;
      });
      ctrl.addEventListener('disconnected', () => { this.agarre.soltar(f); f.inputSource = null; });
      for (const ev of ['selectstart', 'squeezestart']) ctrl.addEventListener(ev, () => this.#tomar(f));
      for (const ev of ['selectend', 'squeezeend']) ctrl.addEventListener(ev, () => this.agarre.soltar(f));
      this.fuentes.push(f);
    }
  }

  #pose(f) {
    if (f.esMano) {
      const t = f.mano.joints['thumb-tip'], i = f.mano.joints['index-finger-tip'];
      if (t && i) {
        const a = t.getWorldPosition(new THREE.Vector3()), b = i.getWorldPosition(new THREE.Vector3());
        return { position: a.add(b).multiplyScalar(0.5), quaternion: f.mano.joints.wrist?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion() };
      }
    }
    return poseDe(f.grip);
  }

  #tomar(f) {
    if (this.agarre.sujeta(f)) return;
    const pose = this.#pose(f);
    const pieza = this.agarre.masCercana(pose.position, f.esMano ? RADIO_MANO : RADIO_MANDO);
    if (pieza && this.agarre.tomar(f, pieza, pose)) this.#vibrar(f, 0.4, 40);
  }

  #vibrar(f, intensidad, ms) {
    f.inputSource?.gamepad?.hapticActuators?.[0]?.pulse?.(intensidad, ms);
  }

  actualizar() {
    for (const f of this.fuentes) {
      if (!f.inputSource) continue;
      const pose = this.#pose(f);
      if (this.agarre.sujeta(f)) this.agarre.mover(f, pose);
      // Botones 3D: se pulsan tocándolos con la punta del índice o el mando
      const punta = f.esMano ? f.mano.joints['index-finger-tip']?.getWorldPosition(new THREE.Vector3()) : pose.position;
      if (punta && this.botones.tocar(punta)) this.#vibrar(f, 0.6, 60);
    }
  }
}
