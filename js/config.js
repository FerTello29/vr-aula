// Parámetros de la escena (metros). Sin secretos.
export const ESCENA = Object.freeze({
  mesa: { ancho: 2.0, fondo: 0.75, alto: 0.75, z: -0.62 },
  pieza: 0.06,                  // tamaño aproximado de cada objeto (apto para pinza)
  recipiente: { interior: 0.22, alto: 0.10, pared: 0.012, separacion: 0.29 },
  // Modelo SketchUp opcional exportado a glTF binario: models/aula.glb
  // Ponga usar: true después de copiar su modelo a models/aula.glb.
  modeloAula: { usar: false, url: 'models/aula.glb', escala: 1, posicion: [0, 0, 0], rotacionY: 0 },
});

export const COLORES = Object.freeze({
  ESF: 0xe4572e, // esferas
  CUB: 0x2e86de, // cubos
  PIR: 0xf4b400, // pirámides
  HEX: 0x17a589, // prismas hexagonales
});
