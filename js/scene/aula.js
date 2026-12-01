// Aula: modelo SketchUp (models/aula.glb) si existe; si no, un aula generada.
// Las mesas siempre son físicas para que la clasificación funcione igual.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/jsm/loaders/GLTFLoader.js';
import { ESCENA } from '../config.js';

function textura(ancho, alto, dibujar) {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  dibujar(c.getContext('2d'), ancho, alto);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function crearLuces(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f72, 1.6));
  const sol = new THREE.DirectionalLight(0xffffff, 1.6);
  sol.position.set(1.5, 3.2, 1.2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 7 });
  sol.shadow.bias = -0.0005;
  scene.add(sol);
}

function aulaGenerada() {
  const g = new THREE.Group();
  g.name = 'aula-generada';
  const piso = textura(512, 512, (x, w, h) => {
    x.fillStyle = '#c9b79c'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#b29f83'; x.lineWidth = 4;
    for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); }
  });
  piso.wrapS = piso.wrapT = THREE.RepeatWrapping; piso.repeat.set(6, 6);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: piso, roughness: 0.9 }));
  suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; g.add(suelo);

  const pared = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.95 });
  const muro = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 3), pared); m.position.set(x, 1.5, z); m.rotation.y = ry; g.add(m); };
  muro(8, 0, -3, 0); muro(8, 0, 3, Math.PI); muro(6, -4, 0, Math.PI / 2); muro(6, 4, 0, -Math.PI / 2);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshStandardMaterial({ color: 0xf7f7f5 }));
  techo.rotation.x = Math.PI / 2; techo.position.y = 3; g.add(techo);
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    l.position.set(x, 2.98, z); g.add(l);
  }
  const pizarra = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.03), new THREE.MeshStandardMaterial({ color: 0xf9fbfb, roughness: 0.3 }));
  pizarra.position.set(-1.9, 1.55, -2.97); g.add(pizarra);
  const marco = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.2, 0.02), new THREE.MeshStandardMaterial({ color: 0x8d99a6 }));
  marco.position.set(-1.9, 1.55, -2.985); g.add(marco);
  const vidrio = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0x6fa8d6, emissiveIntensity: 0.5 });
  for (const z of [-1.6, 0, 1.6]) { const v = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), vidrio); v.position.set(3.99, 1.7, z); v.rotation.y = -Math.PI / 2; g.add(v); }
  return g;
}

export function crearMesas(scene, fisica) {
  const { ancho, fondo, alto, z } = ESCENA.mesa;
  const madera = new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3d4248, roughness: 0.5, metalness: 0.6 });
  const tablero = new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.04, fondo), madera);
  tablero.position.set(0, alto - 0.02, z);
  tablero.castShadow = tablero.receiveShadow = true;
  scene.add(tablero);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pata = new THREE.Mesh(new THREE.BoxGeometry(0.05, alto - 0.04, 0.05), metal);
    pata.position.set(sx * (ancho / 2 - 0.06), (alto - 0.04) / 2, z + sz * (fondo / 2 - 0.06));
    pata.castShadow = true; scene.add(pata);
  }
  fisica.caja(ancho, 0.04, fondo, 0, alto - 0.02, z);
  fisica.suelo();
  return alto; // altura de la superficie
}

/** Carga el modelo SketchUp si existe; devuelve true si se usó. */
export async function crearAula(scene) {
  const cfg = ESCENA.modeloAula;
  if (cfg.usar) try {
    const r = await fetch(cfg.url, { method: 'HEAD', cache: 'no-store' });
    if (r.ok) {
      const gltf = await new GLTFLoader().loadAsync(cfg.url);
      const m = gltf.scene;
      m.scale.setScalar(cfg.escala);
      m.position.fromArray(cfg.posicion);
      m.rotation.y = cfg.rotacionY;
      m.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      scene.add(m);
      return true;
    }
  } catch { /* sin modelo: aula generada */ }
  scene.add(aulaGenerada());
  return false;
}

export { textura };
