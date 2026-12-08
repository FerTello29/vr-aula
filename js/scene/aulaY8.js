// Aula Y8 recreada a partir de fotografías del salón real:
// paredes blancas, vigas y lámparas fluorescentes, proyector en el techo, pizarrón blanco doble,
// tarima al frente con borde blanco, puerta de madera con ventanilla, ventanales con persianas
// verticales, piso de loseta y filas de pupitres (azules y de madera) con sillas azules y negras.
// Los pupitres y sillas se dibujan con InstancedMesh para que el Meta Quest 3 mantenga 72-90 FPS.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';

// Dimensiones del salón (m). El usuario está en z≈0 mirando hacia el pizarrón (z negativo).
export const SALON = Object.freeze({ xMin: -4.2, xMax: 4.2, zFrente: -2.0, zFondo: 6.2, alto: 3.0, tarima: { zFin: -1.35, alto: 0.14 } });

const MAT = {
  pared: new THREE.MeshStandardMaterial({ color: 0xf3f2ee, roughness: 0.95 }),
  techo: new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 1 }),
  viga: new THREE.MeshStandardMaterial({ color: 0xf0efeb, roughness: 0.95 }),
  metalNegro: new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.55, metalness: 0.5 }),
  aluminio: new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.4, metalness: 0.7 }),
  plasticoAzul: new THREE.MeshStandardMaterial({ color: 0x1f56c9, roughness: 0.45 }),
  plasticoNegro: new THREE.MeshStandardMaterial({ color: 0x23252a, roughness: 0.5 }),
  madera: new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.6 }),
  puerta: new THREE.MeshStandardMaterial({ color: 0x8a4a2b, roughness: 0.55 }),
  pizarron: new THREE.MeshStandardMaterial({ color: 0xfbfcfc, roughness: 0.25 }),
  vidrio: new THREE.MeshStandardMaterial({ color: 0xcfe6f7, emissive: 0xbfdcf2, emissiveIntensity: 0.65, roughness: 0.1, transparent: true, opacity: 0.85 }),
  persiana: new THREE.MeshStandardMaterial({ color: 0xd9d3c4, roughness: 0.9, side: THREE.DoubleSide }),
  tubo: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  bordeTarima: new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.8 }),
  proyector: new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.4 }),
  cable: new THREE.MeshBasicMaterial({ color: 0x111111 }),
};

function texturaCanvas(w, h, dibujar, repetir = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repetir); }
  return t;
}

function caja(w, h, d, mat, x, y, z, padre) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); padre.add(m); return m;
}

// ---------- piso, paredes, techo ----------
function estructura(g) {
  const { xMin, xMax, zFrente, zFondo, alto } = SALON;
  const ancho = xMax - xMin, largo = zFondo - zFrente, cx = (xMin + xMax) / 2, cz = (zFrente + zFondo) / 2;
  // Loseta beige 50 cm con junta gris, ligeramente irregular como en las fotos
  const loseta = texturaCanvas(512, 512, (x, w, h) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 196 + ((i * 7 + j * 13) % 9) - 4;
      x.fillStyle = `rgb(${v},${v - 10},${v - 22})`; x.fillRect(i * 128, j * 128, 128, 128);
    }
    x.strokeStyle = '#8d857a'; x.lineWidth = 5;
    for (let k = 0; k <= 4; k++) { x.beginPath(); x.moveTo(0, k * 128); x.lineTo(w, k * 128); x.stroke(); x.beginPath(); x.moveTo(k * 128, 0); x.lineTo(k * 128, h); x.stroke(); }
  }, [ancho / 2, largo / 2]);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), new THREE.MeshStandardMaterial({ map: loseta, roughness: 0.75 }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(cx, 0, cz); piso.receiveShadow = true; g.add(piso);

  const muro = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, alto), MAT.pared); m.position.set(x, alto / 2, z); m.rotation.y = ry; g.add(m); return m; };
  muro(ancho, cx, zFrente, 0);
  muro(ancho, cx, zFondo, Math.PI);
  muro(largo, xMin, cz, Math.PI / 2);
  muro(largo, xMax, cz, -Math.PI / 2);
  // Franja de pintura a media altura (la línea horizontal visible en las paredes)
  for (const [w, x, z, ry] of [[ancho, cx, zFrente + 0.005, 0], [ancho, cx, zFondo - 0.005, Math.PI], [largo, xMax - 0.005, cz, -Math.PI / 2]]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.015), new THREE.MeshBasicMaterial({ color: 0xd8d6d0 }));
    l.position.set(x, 2.35, z); l.rotation.y = ry; g.add(l);
  }
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), MAT.techo);
  techo.rotation.x = Math.PI / 2; techo.position.set(cx, alto, cz); g.add(techo);

  // Vigas de concreto transversales y longitudinal
  for (const z of [-1.2, 1.6, 4.4]) caja(ancho, 0.32, 0.3, MAT.viga, cx, alto - 0.16, z, g);
  caja(0.3, 0.32, largo, MAT.viga, 1.3, alto - 0.16, cz, g);
  // Columnas en las esquinas de los ventanales
  caja(0.3, alto, 0.3, MAT.viga, xMin + 0.15, alto / 2, 1.6, g);
  caja(0.3, alto, 0.3, MAT.viga, xMin + 0.15, alto / 2, 4.4, g);

  // Lámparas fluorescentes (gabinete + 2 tubos)
  for (const x of [-2.4, 0.0, 2.6]) for (const z of [0.2, 3.0, 5.4]) {
    const l = new THREE.Group(); l.position.set(x, alto - 0.05, z); l.rotation.y = Math.PI / 2 * (x === 0 ? 0 : 0.02);
    caja(1.25, 0.06, 0.26, MAT.aluminio, 0, 0, 0, l);
    for (const dz of [-0.06, 0.06]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.2, 8), MAT.tubo); t.rotation.z = Math.PI / 2; t.position.set(0, -0.04, dz); l.add(t); }
    g.add(l);
  }
}

// ---------- tarima, pizarrón, puerta, letrero ----------
function frente(g) {
  const { xMin, xMax, zFrente, tarima } = SALON;
  const ancho = xMax - xMin;
  const fondoT = tarima.zFin - zFrente;
  const loseta = texturaCanvas(256, 256, (x, w, h) => {
    x.fillStyle = '#c6bdb0'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#8d857a'; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
  }, [ancho / 0.5, fondoT / 0.5]);
  const t = new THREE.Mesh(new THREE.BoxGeometry(ancho, tarima.alto, fondoT), [MAT.bordeTarima, MAT.bordeTarima, new THREE.MeshStandardMaterial({ map: loseta, roughness: 0.75 }), MAT.bordeTarima, MAT.bordeTarima, MAT.bordeTarima]);
  t.position.set((xMin + xMax) / 2, tarima.alto / 2, zFrente + fondoT / 2); t.receiveShadow = true; g.add(t);
  // Borde blanco pintado en el piso frente a la tarima
  const borde = new THREE.Mesh(new THREE.PlaneGeometry(ancho, 0.08), new THREE.MeshStandardMaterial({ color: 0xf1efe9 }));
  borde.rotation.x = -Math.PI / 2; borde.position.set((xMin + xMax) / 2, 0.002, tarima.zFin + 0.04); g.add(borde);

  // Pizarrón blanco de dos hojas con marco de aluminio
  const pz = new THREE.Group(); pz.position.set(-0.55, 1.42, zFrente + 0.02);
  caja(3.15, 0.92, 0.025, MAT.aluminio, 0, 0, 0, pz);
  caja(3.08, 0.86, 0.03, MAT.pizarron, 0, 0, 0.003, pz);
  caja(0.012, 0.86, 0.035, MAT.aluminio, 0.3, 0, 0.004, pz);         // unión entre hojas
  caja(3.0, 0.025, 0.06, MAT.aluminio, 0, -0.47, 0.03, pz);         // charola
  g.add(pz);
  // Avisos pegados en el pizarrón y junto a él
  const aviso = (texto, color, w, h, x, y) => {
    const tex = texturaCanvas(256, Math.round(256 * h / w), (c, W, H) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
      c.fillStyle = color; c.fillRect(0, 0, W, H * 0.22);
      c.fillStyle = '#fff'; c.font = `bold ${Math.round(H * 0.11)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillText(texto, W / 2, H * 0.15);
      c.fillStyle = '#9fb3c8'; for (let k = 0; k < 5; k++) c.fillRect(W * 0.12, H * (0.32 + k * 0.12), W * 0.76, H * 0.05);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(x, y, zFrente + 0.04); g.add(m);
  };
  aviso('AVISO', '#1f56c9', 0.2, 0.26, -1.95, 1.65);
  aviso('REGLAMENTO', '#2e7d32', 0.18, 0.32, 0.86, 1.58);
  aviso('PROTECCIÓN CIVIL', '#c62828', 0.2, 0.26, 1.33, 1.38);

  // Puerta de madera con ventanilla y marco café, en la esquina derecha del frente
  const pu = new THREE.Group(); pu.position.set(2.85, 0, zFrente + 0.03);
  caja(1.15, 2.25, 0.06, new THREE.MeshStandardMaterial({ color: 0x6b3a22 }), 0, 1.125, -0.01, pu);
  caja(1.0, 2.15, 0.05, MAT.puerta, 0, 1.075, 0.02, pu);
  caja(0.36, 0.26, 0.055, MAT.vidrio, 0.12, 1.62, 0.025, pu);
  caja(0.04, 0.12, 0.05, MAT.aluminio, -0.4, 1.0, 0.06, pu); // chapa
  g.add(pu);
  // Letrero del aula
  const letrero = texturaCanvas(256, 160, (c, W, H) => {
    c.fillStyle = '#0d2a4d'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f2c14e'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = '#ffffff'; c.font = 'bold 96px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Y8', W / 2, H / 2 + 6);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), new THREE.MeshBasicMaterial({ map: letrero }));
  sign.position.set(2.05, 1.85, zFrente + 0.03); g.add(sign);
  // Contactos eléctricos
  for (const [x, y] of [[-2.55, 1.6], [2.2, 1.35]]) caja(0.07, 0.12, 0.02, MAT.pared, x, y, zFrente + 0.01, g);

  // Escritorio del docente sobre la tarima (lado izquierdo, como en la foto)
  const e = new THREE.Group(); e.position.set(-3.1, SALON.tarima.alto, zFrente + 0.45);
  caja(1.2, 0.035, 0.6, MAT.madera, 0, 0.74, 0, e);
  for (const sx of [-0.56, 0.56]) for (const sz of [-0.26, 0.26]) caja(0.035, 0.74, 0.035, MAT.metalNegro, sx, 0.37, sz, e);
  caja(1.12, 0.5, 0.02, MAT.metalNegro, 0, 0.47, -0.27, e);
  g.add(e);
}

// ---------- ventanales con persianas verticales (pared izquierda) ----------
function ventanas(g) {
  const x = SALON.xMin + 0.02;
  for (const [z0, z1] of [[-1.6, 1.4], [1.8, 4.2], [4.6, 6.0]]) {
    const w = z1 - z0, cz = (z0 + z1) / 2;
    const v = new THREE.Group(); v.position.set(x, 0, cz); v.rotation.y = Math.PI / 2;
    caja(w, 1.55, 0.02, MAT.vidrio, 0, 1.75, 0, v);
    caja(w, 0.05, 0.06, MAT.aluminio, 0, 0.98, 0.02, v);   // antepecho
    caja(w, 0.05, 0.06, MAT.aluminio, 0, 2.52, 0.02, v);
    caja(w, 0.04, 0.05, MAT.aluminio, 0, 1.92, 0.02, v);   // travesaño
    for (let k = 0; k <= Math.round(w / 0.9); k++) caja(0.04, 1.55, 0.05, MAT.aluminio, -w / 2 + k * (w / Math.round(w / 0.9)), 1.75, 0.02, v);
    // Persianas verticales recogidas a un lado y algunas lamas abiertas
    const lamas = Math.round(w / 0.09);
    for (let k = 0; k < lamas; k++) {
      const recogida = k < lamas * 0.35;
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 1.62), MAT.persiana);
      l.position.set(-w / 2 + 0.05 + (recogida ? k * 0.02 : k * 0.09), 1.72, 0.12);
      l.rotation.y = recogida ? 1.45 : 1.15;
      v.add(l);
    }
    caja(w, 0.05, 0.08, MAT.aluminio, 0, 2.56, 0.12, v); // riel
    g.add(v);
  }
}

// ---------- proyector en el techo con su cable ----------
function proyector(g) {
  const p = new THREE.Group(); p.position.set(0.25, SALON.alto, -0.35);
  caja(0.04, 0.42, 0.04, MAT.metalNegro, 0, -0.21, 0, p);
  caja(0.36, 0.02, 0.32, MAT.metalNegro, 0, -0.43, 0, p);
  caja(0.32, 0.1, 0.26, MAT.proyector, 0, -0.5, 0, p);
  const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), MAT.metalNegro);
  lente.rotation.x = Math.PI / 2; lente.position.set(0.06, -0.5, -0.14); p.add(lente);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3b7bff }));
  led.position.set(-0.1, -0.47, -0.131); p.add(led);
  g.add(p);
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0.25, 2.5, -0.33), new THREE.Vector3(0.7, 2.6, -0.5), new THREE.Vector3(1.0, 2.84, -0.9), new THREE.Vector3(1.3, 2.84, -1.2)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 24, 0.006, 6), MAT.cable));
}

// ---------- pupitres y sillas instanciados ----------
function geoCaja(w, h, d, x, y, z) { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); return b; }

function plantillaPupitre() {
  const metal = [];
  for (const sx of [-0.27, 0.27]) for (const sz of [-0.18, 0.18]) metal.push(geoCaja(0.025, 0.74, 0.025, sx, 0.37, sz));
  metal.push(geoCaja(0.56, 0.02, 0.02, 0, 0.62, -0.18), geoCaja(0.56, 0.02, 0.02, 0, 0.62, 0.18));
  for (let k = 0; k < 7; k++) metal.push(geoCaja(0.008, 0.008, 0.36, -0.24 + k * 0.08, 0.6, 0)); // canastilla de alambre
  metal.push(geoCaja(0.5, 0.008, 0.008, 0, 0.6, 0));
  return { tapa: geoCaja(0.6, 0.03, 0.45, 0, 0.755, 0), metal: mergeGeometries(metal) };
}

function plantillaSilla() {
  const metal = [];
  for (const sx of [-0.19, 0.19]) {
    metal.push(geoCaja(0.02, 0.44, 0.02, sx, 0.22, 0.18), geoCaja(0.02, 0.44, 0.02, sx, 0.22, -0.18));
    const respaldo = geoCaja(0.02, 0.42, 0.02, sx, 0.64, 0.2); respaldo.rotateX(-0.08); metal.push(respaldo);
  }
  const asiento = geoCaja(0.42, 0.03, 0.4, 0, 0.45, 0);
  const respaldo = geoCaja(0.42, 0.28, 0.025, 0, 0.73, 0.21); respaldo.rotateX(-0.1);
  return { plastico: mergeGeometries([asiento, respaldo]), metal: mergeGeometries(metal) };
}

function pupitres(g) {
  const pupitre = plantillaPupitre(), silla = plantillaSilla();
  const lugares = [];
  // Filas mirando al pizarrón, detrás de la mesa de trabajo (con pasillo central)
  for (let fila = 0; fila < 6; fila++) {
    for (const col of [-3.3, -2.7, -1.6, -1.0, 0.7, 1.3, 2.4, 3.0]) {
      const z = 1.0 + fila * 0.85;
      const desorden = ((fila * 13 + col * 7) % 5) * 0.02;
      lugares.push({ x: col + desorden, z, ry: (desorden - 0.04) * 0.6, azul: (fila + Math.round(col * 3)) % 3 !== 0, sillaAzul: (fila * 3 + Math.round(col * 5)) % 4 !== 0 });
    }
  }
  // Algunos pupitres a los lados de la mesa de trabajo (frente del salón)
  for (const [x, z] of [[-3.2, -0.6], [-2.6, -0.6], [2.6, -0.4], [3.2, -0.4]]) lugares.push({ x, z, ry: 0.05, azul: true, sillaAzul: true });

  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.receiveShadow = false; m.castShadow = false; g.add(m); return m; };
  const nAzul = lugares.filter((l) => l.azul).length, nMadera = lugares.length - nAzul;
  const nSAzul = lugares.filter((l) => l.sillaAzul).length, nSNegra = lugares.length - nSAzul;
  const tapaAzul = inst(pupitre.tapa, MAT.plasticoAzul, nAzul), tapaMadera = inst(pupitre.tapa, MAT.madera, nMadera);
  const patas = inst(pupitre.metal, MAT.metalNegro, lugares.length);
  const sillaAzul = inst(silla.plastico, MAT.plasticoAzul, nSAzul), sillaNegra = inst(silla.plastico, MAT.plasticoNegro, nSNegra);
  const sillaMetal = inst(silla.metal, MAT.metalNegro, lugares.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), uno = new THREE.Vector3(1, 1, 1);
  const c = { ta: 0, tm: 0, sa: 0, sn: 0 };
  lugares.forEach((l, i) => {
    q.setFromEuler(e.set(0, l.ry, 0));
    m4.compose(new THREE.Vector3(l.x, 0, l.z), q, uno);
    (l.azul ? tapaAzul : tapaMadera).setMatrixAt(l.azul ? c.ta++ : c.tm++, m4);
    patas.setMatrixAt(i, m4);
    q.setFromEuler(e.set(0, l.ry + ((i % 3) - 1) * 0.12, 0));
    m4.compose(new THREE.Vector3(l.x + ((i % 2) - 0.5) * 0.06, 0, l.z + 0.38), q, uno);
    (l.sillaAzul ? sillaAzul : sillaNegra).setMatrixAt(l.sillaAzul ? c.sa++ : c.sn++, m4);
    sillaMetal.setMatrixAt(i, m4);
  });
}

export function crearAulaY8() {
  const g = new THREE.Group();
  g.name = 'aula-Y8';
  estructura(g);
  frente(g);
  ventanas(g);
  proyector(g);
  pupitres(g);
  return g;
}

/** Luces del salón: fluorescentes (hemisférica) + luz de día por los ventanales. */
export function lucesAulaY8(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8ad9c, 1.5));
  const ambiente = new THREE.AmbientLight(0xffffff, 0.35); scene.add(ambiente);
  const dia = new THREE.DirectionalLight(0xfff6e8, 1.5);
  dia.position.set(-3.5, 2.8, 0.8); dia.target.position.set(0.3, 0.7, -0.6);
  dia.castShadow = true;
  dia.shadow.mapSize.set(1024, 1024);
  Object.assign(dia.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
  dia.shadow.bias = -0.0005;
  scene.add(dia, dia.target);
}
