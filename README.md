# vr-aula · Aula virtual de clasificación (prácticas 3.2 y 3.3)

Aula inmersiva en **Three.js + WebXR** para **Meta Quest 3**, con física real (**cannon-es**): 20 figuras
(ESF-01…05, CUB-01…05, PIR-01…05, HEX-01…05) y 4 recipientes (1 esferas, 2 cubos, 3 pirámides, 4 prismas hexagonales).
Cada depósito confirmado se registra en MySQL RDS a través de `https://vr-proxy-kappa.vercel.app/api` y aparece en vivo en el
[monitor](https://fertello29.github.io/vr-monitor/).

- Publicación: https://fertello29.github.io/vr-aula/
- Prueba de sincronización sin escena: https://fertello29.github.io/vr-aula/prueba-sync.html

## Uso

| Dispositivo | Interacción |
|---|---|
| Meta Quest 3 (manos) | Pellizco índice + pulgar para tomar y soltar; tocar los botones de la mesa con el índice |
| Meta Quest 3 (mandos) | Gatillo o grip para tomar y soltar; tocar los botones con el mando |
| PC / móvil | Arrastrar con ratón o dedo; la rueda sube o baja la figura |

**INICIAR** crea el intento (también al entrar en VR). **REINICIAR** espera a que no queden depósitos sin confirmar,
cancela el intento activo, crea uno nuevo y devuelve las figuras a la mesa.

## Reglas de sincronización

- Un depósito se envía **una sola vez**: figura soltada, dentro del recipiente y casi quieta durante 400 ms (no cada frame).
- Cada depósito lleva un UUID (`crypto.randomUUID()`) que se conserva en los reintentos; el servidor decide si es correcto.
- El score del panel solo cuenta respuestas confirmadas. Colores: amarillo = pendiente, verde = acierto (la figura queda fija),
  rojo = error (sáquela y vuelva a intentarlo).
- Sin red: cola en memoria y reintento con espera creciente; el panel indica «no confirmado». Si se pierde la sesión, se avisa.
- Al llegar a 20/20 se llama a `PUT /finalizar`; al salir de la página con el intento activo, `PUT /cancelar`.
- El token del intento solo vive en memoria. No se envían posiciones de manos ni datos personales.

## Estructura

```
index.html · css/aula.css · favicon.svg
js/main.js                 arranque, bucle, botones, enlace con la sesión
js/config.js               medidas y colores; modelo SketchUp opcional
js/fisica.js               mundo cannon-es
js/scene/                  aula, mesa, piezas, recipientes
js/interaccion/            agarre común, escritorio, WebXR (mandos y manos)
js/ui/                     panel de score 3D y botones 3D
js/sync/                   API REST, sesión de intento, detector de depósito, HUD
vendor/                    three 0.170.0 y cannon-es 0.20.0 (licencia MIT), rutas relativas
models/                    modelo SketchUp opcional (ver models/LEEME.md)
prueba-sync.html           prueba del módulo de sincronización sin escena
```

Pruebas locales con Live Server (`http://127.0.0.1:5500`, origen permitido) y backend local:
`index.html?api=http://127.0.0.1:8000/api`.
