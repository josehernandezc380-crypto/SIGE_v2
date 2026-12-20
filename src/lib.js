export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://smojutxbmngxuuzhbuxa.supabase.co";
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNtb2p1dHhibW5neHV1emhidXhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3MDA2ODEsImV4cCI6MjA5OTI3NjY4MX0.-A55wzsWR0sHEm3aJoSF3nw821JKddwYAKn4HmZbonM";

// Nombre que aparece en los boletines (luego se volverá configurable por institución)
export const INSTITUCION = "I.E. Técnica Comercial de Ponedera";

let expireHandler = null;
export const onAuthExpired = (fn) => { expireHandler = fn; };

export async function api(path, token, options = {}) {
  const { headers, ...rest } = options;
  const res = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...rest,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...headers,
    },
  });
  if (res.status === 401 && token && expireHandler) expireHandler();
  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const err = new Error(data?.message || `Error ${res.status}`);
    err.code = data?.code;
    throw err;
  }
  return data;
}

export async function uploadFile(token, path, file) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/documentos/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.message || "No se pudo subir el archivo (¿existe el bucket 'documentos'?)");
  }
}

export async function signedUrl(token, path) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/documentos/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: 300 }),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.message || "No se pudo abrir el documento");
  return `${SUPABASE_URL}/storage/v1${d.signedURL}`;
}

// Escala de desempeño (Decreto 1290). Cada colegio puede ajustarla; este es el estándar más común.
export const desempeno = (n) => (n == null || isNaN(n) ? "—" : n >= 4.6 ? "Superior" : n >= 4.0 ? "Alto" : n >= 3.0 ? "Básico" : "Bajo");
export const fmtNota = (n) => (n == null || isNaN(n) ? "—" : Number(n).toFixed(1));
export const promedio = (arr) => { const v = arr.filter((x) => x != null && !isNaN(x)).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

export const cmpGrupo = (a, b) => (b.año - a.año) || (Number(a.grados?.nombre) - Number(b.grados?.nombre)) || String(a.nombre).localeCompare(String(b.nombre));
export const labelGrupo = (g) => `Grado ${g.grados?.nombre}° ${g.nombre}`;
export const labelGrupoAño = (g) => `${g.año} · ${labelGrupo(g)}`;
export const msgErr = (e) => e?.code === "23505" ? "Ya existe un registro con esos datos." : e?.code === "42501" ? "No tienes permiso para esta acción (revisa las políticas en Supabase)." : (e?.message || "Ocurrió un error.");
