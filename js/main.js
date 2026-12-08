// Aula virtual de clasificación (práctica 3.2 + sincronización 3.3).
import * as THREE from 'three';
import { VRButton } from '../vendor/three/jsm/webxr/VRButton.js';
import { Fisica } from './fisica.js';
import { crearAula, crearLuces, crearMesas } from './scene/aula.js';
import { Piezas } from './scene/piezas.js';
import { Recipientes } from './scene/recipientes.js';
import { Agarre } from './interaccion/agarre.js';
import { InteraccionEscritorio } from './interaccion/escritorio.js';
import { InteraccionXR } from './interaccion/xr.js';
import { Botones } from './ui/botones.js';
import { PanelScore } from './ui/panel.js';
import { AttemptSession, DepositDetector, conectarHud } from './sync/index.js';
import { ESCENA } from './config.js';

// ---------- render ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.getElementById('escena').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe9eef2);
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.02, 50);
camera.position.set(0, 1.6, 0.75);
camera.lookAt(0, 1.0, -1.0);
const rig = new THREE.Group(); // el usuario aparece frente a la mesa
rig.add(camera);
scene.add(rig);

crearLuces(scene);
const fisica = new Fisica();
const alturaMesa = crearMesas(scene, fisica);
const piezas = new Piezas(scene, fisica, alturaMesa);
const recipientes = new Recipientes(scene, fisica, alturaMesa);
const panel = new PanelScore(scene, new THREE.Vector3(-0.15, 1.5, -1.94)); // proyectado sobre el pizarrón del aula Y8
const botones = new Botones(scene);
crearAula(scene).then((usaModelo) => { if (usaModelo) document.body.dataset.modelo = 'sketchup'; });

// ---------- sesión de intento (REST vía Vercel) ----------
const sesion = new AttemptSession();
sesion.instalarCancelacionAlSalir();
const hud = document.getElementById('hud');
conectarHud(sesion, { elemento: hud, onTexto: () => panel.actualizar(sesion.score()) });

const zBotones = ESCENA.mesa.z + ESCENA.mesa.fondo / 2 - 0.07;
const btnIniciar = botones.crear('INICIAR', 0x27ae60, new THREE.Vector3(-0.15, alturaMesa, zBotones), () => iniciar());
const btnReiniciar = botones.crear('REINICIAR', 0xc0392b, new THREE.Vector3(0.05, alturaMesa, zBotones), () => reiniciar());
btnReiniciar.setHabilitado(false);

async function iniciar() {
  if (sesion.idIntento || sesion.creando) return;
  panel.setMensaje('Creando intento en el servidor…');
  try {
    await sesion.iniciar();
    panel.setMensaje('Clasifique cada figura en su recipiente.');
    btnIniciar.setHabilitado(false); btnReiniciar.setHabilitado(true);
  } catch (e) { panel.setMensaje(`No se pudo crear el intento: ${e.message}`); }
}

async function reiniciar() {
  if (sesion.hayPendientes && sesion.estadoSync !== 'sesion_perdida') {
    panel.setMensaje('Espere: hay depósitos sin confirmar.'); return;
  }
  agarre.soltarTodo();
  btnReiniciar.setHabilitado(false);
  panel.setMensaje('Reiniciando…');
  try {
    await sesion.reiniciar();
    piezas.reiniciar(); detector.estado.clear();
    panel.setMensaje('Nuevo intento creado.');
  } catch (e) { panel.setMensaje(e.message); }
  btnReiniciar.setHabilitado(true);
}

sesion.addEventListener('pendiente', (e) => { const p = piezas.porCodigo(e.detail.codigo); if (p) piezas.marcar(p, 'pendiente'); });
sesion.addEventListener('confirmado', (e) => {
  const p = piezas.porCodigo(e.detail.codigo); if (!p) return;
  const idCont = recipientes.lista.find((r) => r.zona.contiene(p.body.position))?.id;
  if (e.detail.correcto) { p.bloqueada = true; piezas.marcar(p, 'acierto'); } else { piezas.marcar(p, 'error'); }
  if (idCont) recipientes.destello(idCont, e.detail.correcto);
});
sesion.addEventListener('rechazado', (e) => { const p = piezas.porCodigo(e.detail.item.codigo); if (p) piezas.marcar(p, 'normal'); });
sesion.addEventListener('finalizado', () => panel.setMensaje('¡Completado! Puede pulsar REINICIAR.'));
sesion.addEventListener('sesionPerdida', () => panel.setMensaje('Se perdió la sesión con el servidor. Pulse REINICIAR.'));

// ---------- detección de depósito estable ----------
const detector = new DepositDetector({
  contenedores: recipientes.lista.map((r) => r.zona),
  posicion: (p) => p.body.position,
  velocidad: (p) => p.body.velocity.length(),
  sujetado: (p) => p.sujetada,
  onDeposito: (p, idContenedor) => {
    if (!sesion.idIntento && !sesion.creando) { panel.setMensaje('Pulse INICIAR antes de clasificar.'); return; }
    sesion.depositar(p.codigo, idContenedor);
  },
});

// ---------- interacción ----------
const agarre = new Agarre(piezas);
new InteraccionEscritorio({ renderer, camera, agarre, piezas, botones, alturaMesa });
const xr = new InteraccionXR({ renderer, scene, rig, agarre, botones });

document.body.appendChild(VRButton.createButton(renderer, { optionalFeatures: ['hand-tracking'] }));
renderer.xr.addEventListener('sessionstart', () => { iniciar(); });
renderer.xr.addEventListener('sessionend', () => { agarre.soltarTodo(); });
document.getElementById('btn-iniciar').addEventListener('click', iniciar);
document.getElementById('btn-reiniciar').addEventListener('click', reiniciar);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- bucle ----------
const reloj = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = reloj.getDelta();
  if (renderer.xr.isPresenting) xr.actualizar();
  fisica.paso(dt);
  // Pieza caída al suelo o fuera de la mesa: vuelve a su sitio (no cuenta como depósito)
  for (const p of piezas.lista) {
    if (!p.sujetada && p.body.position.y < alturaMesa - 0.2) {
      p.body.position.copy(p.inicio); p.body.velocity.setZero(); p.body.angularVelocity.setZero(); p.body.quaternion.set(0, 0, 0, 1);
    }
  }
  detector.actualizar(piezas.lista);
  renderer.render(scene, camera);
});

panel.actualizar(sesion.score());

// Gancho de prueba automatizada (solo con ?debug=1): coloca una pieza sobre un recipiente.
if (new URLSearchParams(location.search).has('debug')) {
  window.__aula = {
    sesion, piezas, recipientes, iniciar, reiniciar, renderer, agarre, xr, botones,
    soltarEn(codigo, idContenedor) {
      const p = piezas.porCodigo(codigo), r = recipientes.porId(idContenedor);
      const n = Number(codigo.slice(-1)), dx = ((n % 3) - 1) * 0.06, dz = (n > 3 ? 1 : -1) * 0.05;
      p.body.position.set(r.centro.x + dx, r.centro.y + 0.06, r.centro.z + dz);
      p.body.velocity.setZero(); p.body.angularVelocity.setZero(); p.body.wakeUp();
    },
    sacar(codigo) { const p = piezas.porCodigo(codigo); p.body.position.copy(p.inicio); p.body.velocity.setZero(); p.body.wakeUp(); },
  };
}
