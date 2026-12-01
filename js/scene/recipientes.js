// 4 recipientes físicos abiertos: 1 esferas, 2 cubos, 3 pirámides, 4 prismas hexagonales.
import * as THREE from 'three';
import { COLORES, ESCENA } from '../config.js';
import { DepositDetector } from '../sync/depositDetector.js';

const DEF = [
  { id: 1, nombre: 'Esferas', prefijo: 'ESF', icono: '●' },
  { id: 2, nombre: 'Cubos', prefijo: 'CUB', icono: '■' },
  { id: 3, nombre: 'Pirámides', prefijo: 'PIR', icono: '▲' },
  { id: 4, nombre: 'Prismas hex.', prefijo: 'HEX', icono: '⬢' },
];

function cartel(def) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#' + COLORES[def.prefijo].toString(16).padStart(6, '0'); x.fillRect(0, 0, 256, 96);
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left';
  // Icono dibujado (no depende de la fuente del visor)
  x.beginPath();
  const cx = 34, cy = 48, r = 18;
  if (def.prefijo === 'ESF') x.arc(cx, cy, r, 0, Math.PI * 2);
  else if (def.prefijo === 'CUB') x.rect(cx - r, cy - r, 2 * r, 2 * r);
  else if (def.prefijo === 'PIR') { x.moveTo(cx, cy - r); x.lineTo(cx + r, cy + r); x.lineTo(cx - r, cy + r); x.closePath(); }
  else for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; x[k ? 'lineTo' : 'moveTo'](cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  x.fill();
  const texto = `${def.id} ${def.nombre}`;
  let px = 40;
  do { x.font = `bold ${px}px system-ui, sans-serif`; px -= 2; } while (x.measureText(texto).width > 186 && px > 16);
  x.fillText(texto, 62, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t });
}

export class Recipientes {
  constructor(scene, fisica, alturaMesa) {
    const { interior, alto, pared, separacion } = ESCENA.recipiente;
    const { z } = ESCENA.mesa;
    const ext = interior + 2 * pared;
    const mat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.5, transparent: true, opacity: 0.85 });
    this.lista = DEF.map((def, i) => {
      const cx = 0.42 + (i % 2) * separacion;
      const cz = z - 0.14 + Math.floor(i / 2) * separacion * 0.9;
      const g = new THREE.Group(); g.position.set(cx, alturaMesa, cz); g.name = `recipiente-${def.id}`;
      const partes = [
        [ext, pared, ext, 0, pared / 2, 0],
        [ext, alto, pared, 0, alto / 2, -ext / 2 + pared / 2],
        [ext, alto, pared, 0, alto / 2, ext / 2 - pared / 2],
        [pared, alto, ext, -ext / 2 + pared / 2, alto / 2, 0],
        [pared, alto, ext, ext / 2 - pared / 2, alto / 2, 0],
      ];
      for (const [w, h, d, x, y, zz] of partes) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, zz); m.castShadow = m.receiveShadow = true; g.add(m);
        fisica.caja(w, h, d, cx + x, alturaMesa + y, cz + zz);
      }
      const franja = new THREE.Mesh(new THREE.BoxGeometry(ext, 0.012, ext), new THREE.MeshStandardMaterial({ color: COLORES[def.prefijo] }));
      franja.position.y = pared + 0.0005; franja.scale.set(0.92, 0.1, 0.92); g.add(franja);
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(ext, ext * 0.375), cartel(def));
      lbl.position.set(0, alto + 0.05, -ext / 2); lbl.rotation.x = -0.25; g.add(lbl); // detrás: no tapa el interior
      scene.add(g);
      const caja = new THREE.Box3(
        new THREE.Vector3(cx - interior / 2, alturaMesa + pared - 0.01, cz - interior / 2),
        new THREE.Vector3(cx + interior / 2, alturaMesa + alto, cz + interior / 2));
      return { ...def, grupo: g, franja, centro: new THREE.Vector3(cx, alturaMesa + alto, cz),
        zona: DepositDetector.desdeBox3(def.id, caja, 0.08) };
    });
  }

  porId(id) { return this.lista.find((r) => r.id === id); }

  destello(id, ok) {
    const r = this.porId(id); if (!r) return;
    const m = r.franja.material;
    m.emissive.setHex(ok ? 0x2ecc71 : 0xff2d2d); m.emissiveIntensity = 0.9;
    clearTimeout(r.t); r.t = setTimeout(() => { m.emissiveIntensity = 0; }, 900);
  }
}
