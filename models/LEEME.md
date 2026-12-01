# Modelo SketchUp (opcional)

1. En SketchUp exporte el aula a glTF binario (`.glb`) en metros, con el piso en Y = 0.
2. Guárdelo aquí como `models/aula.glb` (mantenga el archivo < 20 MB y revise la licencia de las texturas).
3. En `js/config.js` cambie `modeloAula.usar` a `true` y ajuste `escala`, `posicion` y `rotacionY` si hace falta.

La mesa, los recipientes y las figuras siguen siendo físicos aunque se use el modelo: el modelo es la decoración del aula.
