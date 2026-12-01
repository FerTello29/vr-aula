// Cliente REST del aula. El token del intento vive SOLO en memoria (nunca localStorage).
import { SYNC_CONFIG } from './config.js';

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;   // 0 = red/timeout
    this.code = code;
  }
  /** Errores transitorios: se reintenta con el mismo UUID. */
  get reintentable() {
    return this.status === 0 || this.status === 429 || this.status === 502 || this.status === 503 || this.status === 504 || this.status >= 500;
  }
}

async function solicitud(method, path, { token, body, keepalive = false } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SYNC_CONFIG.TIMEOUT_MS);
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`${SYNC_CONFIG.API_BASE}${path}`, {
      method, headers, cache: 'no-store', keepalive, signal: ctrl.signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data = null;
    try { data = await res.json(); } catch { /* sin cuerpo */ }
    if (!res.ok) throw new HttpError(res.status, data?.code ?? 'HTTP', data?.detail ?? `HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(0, 'RED', err.name === 'AbortError' ? 'Tiempo de espera agotado' : 'Red no disponible');
  } finally {
    clearTimeout(timer);
  }
}

export const apiAula = {
  crearIntento: () => solicitud('POST', '/intentos'),
  registrar: (id, token, codigo, idContenedor, claveEvento) =>
    solicitud('POST', `/intentos/${id}/eventos`, { token, body: { codigo, id_contenedor: idContenedor, clave_evento: claveEvento } }),
  finalizar: (id, token) => solicitud('PUT', `/intentos/${id}/finalizar`, { token }),
  cancelar: (id, token, keepalive = false) => solicitud('PUT', `/intentos/${id}/cancelar`, { token, keepalive }),
  dashboard: (id) => solicitud('GET', `/intentos/${id}/dashboard`),
};
