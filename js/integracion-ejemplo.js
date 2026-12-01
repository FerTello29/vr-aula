// EJEMPLO de integración en la escena Three.js/WebXR existente de la práctica 3.2.
// No reemplaza su escena: copie solo las partes necesarias en su main.js.
// Supone que ya tiene: scene, renderer, la lista de 20 piezas con su cuerpo físico,
// los 4 recipientes (mallas) y una forma de saber si la pinza sostiene una pieza.
import * as THREE from 'three'; // use el mismo import map / ruta que ya utiliza su proyecto
import { AttemptSession, DepositDetector, conectarHud, CODIGOS } from './sync/index.js';

export function integrarSincronizacion({ renderer, piezas, recipientes, estaSujetada, velocidadDe, panelScore }) {
  // 1) Asociar cada pieza a su código (ESF-01…HEX-05). Ajuste el orden a su escena.
  piezas.forEach((malla, i) => { malla.userData.codigo ??= CODIGOS[i]; });

  // 2) Recipientes 1..4 a partir de su caja envolvente en mundo.
  const contenedores = recipientes.map((malla, i) =>
    DepositDetector.desdeBox3(malla.userData.idContenedor ?? i + 1, new THREE.Box3().setFromObject(malla)));

  // 3) Sesión de intento (token solo en memoria) y HUD.
  const sesion = new AttemptSession();
  sesion.instalarCancelacionAlSalir();
  conectarHud(sesion, { onTexto: (lineas) => panelScore?.(lineas) }); // p.ej. redibujar CanvasTexture

  // 4) Detector de depósito estable: envía UNA clasificación al soltar y estabilizarse.
  const v = new THREE.Vector3();
  const detector = new DepositDetector({
    contenedores,
    posicion: (m) => m.getWorldPosition(v),
    velocidad: velocidadDe,          // p.ej. (m) => m.userData.body.velocity.length()  (cannon-es)
    sujetado: estaSujetada,          // p.ej. (m) => m.userData.agarrada === true
    onDeposito: (m, idContenedor) => sesion.depositar(m.userData.codigo, idContenedor),
  });

  // 5) En el bucle existente, después del paso físico (no reemplace su setAnimationLoop):
  //    detector.actualizar(piezas);
  // 6) Al pulsar "Iniciar" o al entrar en sesión XR:
  //    await sesion.iniciar();
  // 7) Al reiniciar la escena:
  //    await sesion.reiniciar();  // bloquea si hay depósitos sin confirmar, cancela y crea otro intento
  renderer.xr.addEventListener('sessionend', () => { /* opcional: sesion.cancelar() si abandona */ });

  return { sesion, detector };
}
