# Integración del aula VR (práctica 3.2 → 3.3)

Estos archivos se **añaden** al proyecto 3.2 (rama `practica-3-3`); no sustituyen la escena SketchUp, la física,
las mesas, los recipientes, el seguimiento de manos ni la pinza.

```bash
git switch -c practica-3-3
```

Copie `js/sync/` dentro de su proyecto (junto a su `main.js`) y `prueba-sync.html` en la raíz.

| Archivo | Función |
|---|---|
| `js/sync/config.js` | `API_BASE` (Vercel), códigos ESF/CUB/PIR/HEX-01…05 y contenedores 1…4 |
| `js/sync/apiClient.js` | Fetch async/await; token en memoria; Bearer |
| `js/sync/attemptSession.js` | Cola serializada, UUID por depósito conservado al reintentar, espera creciente, score solo con datos confirmados, finalizar en 20/20, cancelar al reiniciar/abandonar, bloqueo de reinicio con pendientes, aviso de sesión perdida |
| `js/sync/depositDetector.js` | Depósito estable: soltado + dentro del recipiente + velocidad < umbral durante 400 ms → **un** envío |
| `js/sync/syncHud.js` | Texto de score/estado (DOM o panel 3D con CanvasTexture) |
| `js/integracion-ejemplo.js` | Ejemplo de cableado con Three.js (adapte nombres a su escena) |
| `prueba-sync.html` | Página de prueba sin visor que usa el mismo módulo |

## Pasos en su `main.js`

1. Asigne `userData.codigo` a cada pieza (5 por categoría) y `userData.idContenedor` (1 esferas, 2 cubos, 3 pirámides, 4 prismas hexagonales) a cada recipiente.
2. Cree `AttemptSession` y `DepositDetector` como en `js/integracion-ejemplo.js`.
3. En el bucle existente, después del paso físico: `detector.actualizar(piezas)`.
4. Al iniciar: `await sesion.iniciar()`. Al reiniciar: `await sesion.reiniciar()`.
5. Pinte el score con el evento `score` (aciertos/errores confirmados), y muestre `sync` (pendiente / reintentando / sesión perdida).
6. Opcional: cuando `sesion.estaAcertado(codigo)` sea true, puede fijar la pieza para que no se vuelva a mover.

Nunca coloque credenciales RDS, claves PEM ni el token DuckDNS en JavaScript. No se envían posiciones de manos ni datos personales.
Pruebe en Live Server (`http://127.0.0.1:5500`, origen permitido) y luego en Meta Quest Browser desde GitHub Pages.
