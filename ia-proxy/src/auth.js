/* Identité : « Continuer avec Google » pour le site du cours.
 *
 * Le jeton que Google remet au navigateur est vérifié ici, avec les clés
 * publiques de Google — on ne croit jamais le navigateur sur parole.
 *
 * Tout est facultatif : sans la base D1 ou sans GOOGLE_CLIENT_ID, chaque
 * route répond « pas configuré » et le site continue de marcher au code.
 */

const CERTS = "https://www.googleapis.com/oauth2/v3/certs";
const EMISORES = ["accounts.google.com", "https://accounts.google.com"];
const DIAS_SESION = 60;
const MARGEN_RELOJ = 300;               // secondes de tolérance sur exp/iat

let cacheClaves = { claves: null, hasta: 0 };

function b64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const texto = (u8) => new TextDecoder().decode(u8);

async function claves() {
  const ahora = Date.now();
  if (cacheClaves.claves && ahora < cacheClaves.hasta) return cacheClaves.claves;
  const r = await fetch(CERTS);
  if (!r.ok) throw new Error("certs " + r.status);
  const { keys } = await r.json();
  const cc = r.headers.get("Cache-Control") || "";
  const m = /max-age=(\d+)/.exec(cc);
  cacheClaves = { claves: keys, hasta: ahora + (m ? Number(m[1]) : 3600) * 1000 };
  return keys;
}

/** Rend les claims si le jeton est authentique et destiné à ce site, sinon null. */
export async function verificaGoogle(jwt, clientId) {
  if (typeof jwt !== "string") return null;
  const trozos = jwt.split(".");
  if (trozos.length !== 3) return null;

  let cab, cuerpo;
  try {
    cab = JSON.parse(texto(b64url(trozos[0])));
    cuerpo = JSON.parse(texto(b64url(trozos[1])));
  } catch (e) { return null; }
  if (cab.alg !== "RS256" || !cab.kid) return null;

  let jwks;
  try { jwks = await claves(); } catch (e) { return null; }
  let jwk = jwks.find((k) => k.kid === cab.kid);
  if (!jwk) {                                   // rotation : on relit une fois
    cacheClaves = { claves: null, hasta: 0 };
    try { jwks = await claves(); } catch (e) { return null; }
    jwk = jwks.find((k) => k.kid === cab.kid);
    if (!jwk) return null;
  }

  let clave;
  try {
    clave = await crypto.subtle.importKey(
      "jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  } catch (e) { return null; }

  const firmado = new TextEncoder().encode(trozos[0] + "." + trozos[1]);
  let bien = false;
  try {
    bien = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", clave, b64url(trozos[2]), firmado);
  } catch (e) { return null; }
  if (!bien) return null;

  const ahora = Math.floor(Date.now() / 1000);
  if (!EMISORES.includes(cuerpo.iss)) return null;
  if (cuerpo.aud !== clientId) return null;          // un jeton pour un autre site : non
  if (!cuerpo.exp || cuerpo.exp + MARGEN_RELOJ < ahora) return null;
  if (cuerpo.iat && cuerpo.iat - MARGEN_RELOJ > ahora) return null;
  if (!cuerpo.sub) return null;
  if (cuerpo.email && cuerpo.email_verified === false) return null;
  return cuerpo;
}

async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function abreSesion(db, alumnoId) {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const jeton = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const expira = new Date(Date.now() + DIAS_SESION * 86400000).toISOString();
  await db.prepare("INSERT INTO sesion (hash, alumno_id, expira) VALUES (?1, ?2, ?3)")
          .bind(await sha256(jeton), alumnoId, expira).run();
  return jeton;
}

const ficha = (a, jeton) => ({
  codigo: a.codigo, pin: a.pin, nombre: a.nombre, estado: a.estado, sesion: jeton,
});

async function visto(db, id) {
  await db.prepare("UPDATE alumno SET ultimo_acceso = datetime('now') WHERE id = ?1").bind(id).run();
}

/* ---------- les routes, appelées depuis index.js ---------- */

export function configurado(env) {
  return Boolean(env && env.DB && env.GOOGLE_CLIENT_ID);
}

/** Qui suis-je, d'après le jeton gardé par le navigateur. Aucun aller-retour Google. */
export async function sesion(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const jeton = typeof body.sesion === "string" ? body.sesion : "";
  if (!/^[0-9a-f]{64}$/.test(jeton)) return { code: "sin_sesion" };
  const fila = await env.DB.prepare(
    `SELECT a.* FROM sesion s JOIN alumno a ON a.id = s.alumno_id
      WHERE s.hash = ?1 AND s.expira > datetime('now')`).bind(await sha256(jeton)).first();
  if (!fila) return { code: "sin_sesion" };
  if (fila.estado === "baja") return { code: "cuenta_inactiva" };
  await visto(env.DB, fila.id);
  return { data: ficha(fila, jeton) };
}

/** Premier contact : le jeton Google. Connue → on ouvre. Inconnue → il faut relier. */
export async function entraGoogle(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const claims = await verificaGoogle(body.credential, env.GOOGLE_CLIENT_ID);
  if (!claims) return { code: "token_invalido" };
  const fila = await env.DB.prepare("SELECT * FROM alumno WHERE google_sub = ?1")
                           .bind(claims.sub).first();
  if (!fila) return { data: { estado: "vincular", nombre: claims.name || "", email: claims.email || "" } };
  if (fila.estado === "baja") return { code: "cuenta_inactiva" };
  await visto(env.DB, fila.id);
  return { data: ficha(fila, await abreSesion(env.DB, fila.id)) };
}

/** Une seule fois par élève : son ancien code + PIN relie son compte Google. */
export async function vincula(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const claims = await verificaGoogle(body.credential, env.GOOGLE_CLIENT_ID);
  if (!claims) return { code: "token_invalido" };
  const codigo = String(body.codigo || "").trim().toUpperCase();
  const pin = String(body.pin || "").trim();
  const fila = await env.DB.prepare("SELECT * FROM alumno WHERE codigo = ?1 AND pin = ?2")
                           .bind(codigo, pin).first();
  if (!fila) return { code: "codigo_incorrecto" };
  if (fila.estado === "baja") return { code: "cuenta_inactiva" };
  if (fila.google_sub && fila.google_sub !== claims.sub) return { code: "ya_vinculado" };
  try {
    await env.DB.prepare(
      "UPDATE alumno SET google_sub = ?1, email = ?2, nombre = COALESCE(NULLIF(nombre,''), ?3) WHERE id = ?4")
      .bind(claims.sub, claims.email || null, claims.name || fila.nombre, fila.id).run();
  } catch (e) {
    return { code: "email_ya_usado" };     // UNIQUE(email) : deux comptes, une élève
  }
  await visto(env.DB, fila.id);
  const fresca = await env.DB.prepare("SELECT * FROM alumno WHERE id = ?1").bind(fila.id).first();
  return { data: ficha(fresca, await abreSesion(env.DB, fila.id)) };
}

export async function sale(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const jeton = typeof body.sesion === "string" ? body.sesion : "";
  if (/^[0-9a-f]{64}$/.test(jeton)) {
    await env.DB.prepare("DELETE FROM sesion WHERE hash = ?1").bind(await sha256(jeton)).run();
  }
  // au passage, on balaie ce qui a expiré
  try { await env.DB.prepare("DELETE FROM sesion WHERE expira <= datetime('now')").run(); } catch (e) {}
  return { data: { ok: true } };
}
