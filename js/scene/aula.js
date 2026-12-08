// Aula: modelo SketchUp (models/aula.glb) si existe; si no, un aula generada.
// Las mesas siempre son físicas para que la clasificación funcione igual.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/jsm/loaders/GLTFLoader.js';
import { ESCENA } from '../config.js';
import { crearAulaY8, lucesAulaY8 } from './aulaY8.js';

function textura(ancho, alto, dibujar) {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  dibujar(c.getContext('2d'), ancho, alto);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function crearLuces(scene) { lucesAulaY8(scene); }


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
  scene.add(crearAulaY8());
  return false;
}

export { textura };
