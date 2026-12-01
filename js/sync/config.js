// Configuración pública del aula (sin secretos). Sustituya PROYECTO por su proyecto Vercel.
const params = new URLSearchParams(location.search);

export const SYNC_CONFIG = Object.freeze({
  API_BASE: params.get('api') ?? 'https://vr-proxy-kappa.vercel.app/api',
  TOTAL_OBJETOS: 20,
  REINTENTO_BASE_MS: 1000,
  REINTENTO_MAX_MS: 30000,
  TIMEOUT_MS: 10000,
});

// Contrato común con el SQL del docente.
export const CATEGORIAS = Object.freeze({
  ESF: { contenedor: 1, nombre: 'Esferas' },
  CUB: { contenedor: 2, nombre: 'Cubos' },
  PIR: { contenedor: 3, nombre: 'Pirámides' },
  HEX: { contenedor: 4, nombre: 'Prismas hexagonales' },
});

export const CODIGOS = Object.freeze(
  Object.keys(CATEGORIAS).flatMap((p) => [1, 2, 3, 4, 5].map((n) => `${p}-0${n}`)),
);
