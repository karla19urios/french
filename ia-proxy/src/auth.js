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
/* La session ne se referme pas toute seule : elle tient jusqu'à ce que
   l'élève clique « Fermer la session », ou que la professeure la fasse
   sortir. Dix ans, c'est la façon d'écrire « jamais » dans une colonne qui
   demande une date — et RENUEVA_SI la repousse à chaque visite, pour que
   les sessions ouvertes avant ce changement cessent de vieillir. */
const DIAS_SESION = 3650;
const RENUEVA_SI = 3285;                // il reste moins de neuf ans : on repousse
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
  if (cuerpo.email && (cuerpo.email_verified === false || cuerpo.email_verified === "false")) return null;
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

const ficha = (a, jeton, env) => ({
  codigo: a.codigo, pin: a.pin, nombre: a.nombre, estado: a.estado, sesion: jeton,
  correo: a.email || "", profesora: esProfesora(env, a.email),
  plan: a.plan || "",
});

/* Les plans vendus. La même liste qu'assets/planes.js côté site : si l'une
 * change, l'autre doit changer avec. Une chaîne vide = aucun plan, et alors
 * rien n'est caché (la professeure, et les élèves d'avant les plans). */
export const PLANES = ["mobilite", "nclc7", "tef-express", "tcf-express", "general"];

/* La colonne `plan` est arrivée après la base. On l'ajoute une fois par
 * isolate, sans bruit : si elle existe déjà, SQLite refuse et c'est très
 * bien. Rien d'autre ne dépend du résultat. */
let colonnePlan = null;
export function aseguraPlan(db) {
  if (!colonnePlan) {
    colonnePlan = db
      .prepare("ALTER TABLE alumno ADD COLUMN plan TEXT NOT NULL DEFAULT ''")
      .run()
      .then(() => true, () => true);
  }
  return colonnePlan;
}

/* ---------- la professeure ----------
 *
 * Elle n'est marquée nulle part dans la base : elle est l'adresse posée dans
 * PROFESORA_EMAIL, du côté de Cloudflare. Rien de personnel ne traîne donc
 * dans le dépôt, qui est public, et il n'y a aucune colonne à ajouter à la
 * main. Changer d'adresse, c'est changer une variable.
 */
function normCorreo(v) { return typeof v === "string" ? v.trim().toLowerCase() : ""; }

/* Google annonce « adresse vérifiée » tantôt en booléen, tantôt en texte,
   selon le chemin par lequel le jeton est passé. Exiger le booléen strict
   renverrait l'élève vers l'écran du code, sans la moindre erreur visible :
   on aurait cherché longtemps. */
function verificado(v) { return v === true || v === "true"; }

function esProfesora(env, correo) {
  const suya = normCorreo(env && env.PROFESORA_EMAIL);
  return Boolean(suya) && normCorreo(correo) === suya;
}

/* ---------- la porte grande ouverte, le temps d'avant la vente ----------
 *
 * Tant que le cours n'est pas en vente, n'importe quel compte Google entre :
 * on ne demande pas de code, on inscrit la personne au passage — son nom et
 * son adresse, tels que Google les donne — et on la marque « visitante ».
 *
 * C'est un interrupteur, pas une décision gravée : REGISTRO_ABIERTO, du côté
 * de Cloudflare. Absent, il est fermé. Le jour de la vente, on l'efface et
 * seules les adresses inscrites par la professeure passent — sans toucher au
 * code, sans redéploiement.
 */
export function registroAbierto(env) {
  const v = normCorreo(env && env.REGISTRO_ABIERTO);
  return v === "si" || v === "sí" || v === "yes" || v === "true" || v === "1";
}

/* Un code et un PIN pour une élève qui n'en aura jamais besoin : la table les
   exige, et ils restent le dépannage du jour où Google ne répond pas. */
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // sans I, O, 0 ni 1

async function codigoLibre(db) {
  for (let intento = 0; intento < 12; intento++) {
    const b = new Uint8Array(6);
    crypto.getRandomValues(b);
    let c = "";
    for (const x of b) c += ALFABETO[x % ALFABETO.length];
    const ocupado = await db.prepare("SELECT 1 FROM alumno WHERE codigo = ?1").bind(c).first();
    if (!ocupado) return c;
  }
  throw new Error("pas de code libre");
}

function pinNuevo() {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return String(1000 + (b[0] % 9000));
}

async function visto(db, id) {
  await db.prepare("UPDATE alumno SET ultimo_acceso = datetime('now') WHERE id = ?1").bind(id).run();
}

/* ---------- les routes, appelées depuis index.js ---------- */

export function configurado(env) {
  return Boolean(env && env.DB && env.GOOGLE_CLIENT_ID);
}

/** Qui suis-je, d'après le jeton gardé par le navigateur. Aucun aller-retour Google. */
export async function sesion(env, body) {
  if (env && env.DB) await aseguraPlan(env.DB);
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const jeton = typeof body.sesion === "string" ? body.sesion : "";
  if (!/^[0-9a-f]{64}$/.test(jeton)) return { code: "sin_sesion" };
  const fila = await env.DB.prepare(
    `SELECT a.* FROM sesion s JOIN alumno a ON a.id = s.alumno_id
      WHERE s.hash = ?1 AND s.expira > datetime('now')`).bind(await sha256(jeton)).first();
  if (!fila) return { code: "sin_sesion" };
  if (fila.estado === "baja") return { code: "cuenta_inactiva" };
  await visto(env.DB, fila.id);
  await renueva(env.DB, jeton);
  return { data: ficha(fila, jeton, env) };
}

/** Repousser la date de fin à chaque visite — mais pas à chaque page : on
 *  n'écrit que si l'échéance s'est rapprochée, donc au plus une fois par an. */
async function renueva(db, jeton) {
  try {
    const hasta = new Date(Date.now() + DIAS_SESION * 86400000).toISOString();
    const limite = new Date(Date.now() + RENUEVA_SI * 86400000).toISOString();
    await db.prepare(
      "UPDATE sesion SET expira = ?2 WHERE hash = ?1 AND expira < ?3")
      .bind(await sha256(jeton), hasta, limite).run();
  } catch (e) {
    /* une session qui ne se renouvelle pas vaut mieux qu'une page qui casse */
  }
}

/** Premier contact : le jeton Google.
 *
 * Trois portes, dans cet ordre. Le compte déjà relié, c'est tous les jours.
 * L'adresse inscrite par la professeure, c'est la première fois d'une élève
 * nouvelle : elle n'a jamais de code à recopier. Le code et le PIN ne servent
 * plus qu'aux élèves d'avant, dont l'adresse n'est pas encore dans la base —
 * une fois reliées, elles ne les revoient jamais.
 */
export async function entraGoogle(env, body) {
  if (env && env.DB) await aseguraPlan(env.DB);
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const claims = await verificaGoogle(body.credential, env.GOOGLE_CLIENT_ID);
  if (!claims) return { code: "token_invalido" };

  let fila = await env.DB.prepare("SELECT * FROM alumno WHERE google_sub = ?1")
                         .bind(claims.sub).first();

  /* Google doit avoir vérifié l'adresse. Sans cette garde, il suffirait de se
     déclarer une adresse pour entrer chez celle qui la porte. */
  const correo = normCorreo(claims.email);
  const fiable = Boolean(correo) && verificado(claims.email_verified);

  if (!fila && fiable) {
    fila = await env.DB.prepare(
      "SELECT * FROM alumno WHERE lower(email) = ?1 AND google_sub IS NULL")
      .bind(correo).first();
    if (fila) {
      await env.DB.prepare("UPDATE alumno SET google_sub = ?1 WHERE id = ?2")
                  .bind(claims.sub, fila.id).run();
      fila.google_sub = claims.sub;
    }
  }

  /* La professeure : sa ligne se crée toute seule, pour qu'il n'y ait rien à
     préparer à la main avant de pouvoir entrer la première fois. */
  if (!fila && fiable && esProfesora(env, correo)) {
    await env.DB.prepare(
      "INSERT INTO alumno (nombre, codigo, pin, google_sub, email) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(claims.name || "Professeure", await codigoLibre(env.DB), pinNuevo(), claims.sub, correo)
      .run();
    fila = await env.DB.prepare("SELECT * FROM alumno WHERE google_sub = ?1")
                       .bind(claims.sub).first();
  }

  /* Personne ne la connaît et la porte est ouverte : on ne l'inscrit pas en
     silence, on lui demande son nom d'abord. Google donne parfois « tom.b »,
     tiré de l'adresse, qui ne dirait rien à la professeure dans sa liste.
     Rien n'est écrit tant qu'elle n'a pas répondu : une personne qui ferme
     l'onglet ne laisse pas de fiche à moitié faite. */
  if (!fila && fiable && registroAbierto(env)) {
    return { data: { estado: "nueva", nombre: claims.name || "", email: correo } };
  }

  if (!fila) {
    /* On ne devrait jamais arriver ici quand la porte est ouverte. Si ça
       arrive, « porque » dit laquelle des trois conditions a manqué, au lieu
       de nous laisser deviner devant un écran qui réclame un code. */
    return { data: {
      estado: "vincular",
      nombre: claims.name || "",
      email: claims.email || "",
      porque: !correo ? "sin_correo"
            : !verificado(claims.email_verified) ? "correo_sin_verificar"
            : !registroAbierto(env) ? "registro_cerrado"
            : "desconocido",
    } };
  }
  if (fila.estado === "baja") return { code: "cuenta_inactiva" };
  await visto(env.DB, fila.id);
  return { data: ficha(fila, await abreSesion(env.DB, fila.id), env) };
}

/** Une seule fois par élève : son ancien code + PIN relie son compte Google. */
export async function vincula(env, body) {
  if (env && env.DB) await aseguraPlan(env.DB);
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
  return { data: ficha(fresca, await abreSesion(env.DB, fila.id), env) };
}

/** Entrer avec le code et le PIN, mais vérifiés par la base et non par une
 *  liste écrite dans la page. C'est ce qui permettra, le jour où tout le monde
 *  sera relié à Google, d'effacer les soixante-trois codes du source des pages.
 */
export async function entraCodigo(env, body) {
  if (env && env.DB) await aseguraPlan(env.DB);
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const codigo = String(body.codigo || "").trim().toUpperCase();
  const pin = String(body.pin || "").trim();
  if (!codigo || !pin) return { code: "codigo_incorrecto" };
  const fila = await env.DB.prepare("SELECT * FROM alumno WHERE codigo = ?1 AND pin = ?2")
                           .bind(codigo, pin).first();
  if (!fila) return { code: "codigo_incorrecto" };
  if (fila.estado === "baja") return { code: "cuenta_inactiva" };
  await visto(env.DB, fila.id);
  return { data: ficha(fila, await abreSesion(env.DB, fila.id), env) };
}

/** Deuxième temps de la première visite : elle a dit son nom, on l'inscrit.
 *  C'est ici — et nulle part ailleurs — qu'une élève naît toute seule. */
export async function registraAlumna(env, body) {
  if (env && env.DB) await aseguraPlan(env.DB);
  if (!configurado(env)) return { code: "auth_no_configurado" };
  if (!registroAbierto(env)) return { code: "registro_cerrado" };

  const claims = await verificaGoogle(body.credential, env.GOOGLE_CLIENT_ID);
  if (!claims) return { code: "token_invalido" };
  const correo = normCorreo(claims.email);
  if (!correo || !verificado(claims.email_verified)) return { code: "correo_sin_verificar" };

  const nombre = recorta(body.nombre, 120);
  if (nombre.length < 2) return { code: "falta_nombre" };

  /* Entre sa question et sa réponse, elle a pu être inscrite ailleurs — un
     second onglet, ou la professeure au même moment. On ouvre, on ne double
     pas, et on garde le nom que la professeure avait mis. */
  let fila = await env.DB.prepare("SELECT * FROM alumno WHERE google_sub = ?1")
                         .bind(claims.sub).first();
  if (!fila) {
    fila = await env.DB.prepare("SELECT * FROM alumno WHERE lower(email) = ?1")
                       .bind(correo).first();
    if (fila) {
      await env.DB.prepare("UPDATE alumno SET google_sub = ?1 WHERE id = ?2")
                  .bind(claims.sub, fila.id).run();
    }
  }

  if (!fila) {
    try {
      await env.DB.prepare(
        "INSERT INTO alumno (nombre, codigo, pin, google_sub, email) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(nombre, await codigoLibre(env.DB), pinNuevo(), claims.sub, correo).run();
    } catch (e) {
      /* course entre deux onglets : la ligne existe, on la relit */
    }
    fila = await env.DB.prepare("SELECT * FROM alumno WHERE google_sub = ?1")
                       .bind(claims.sub).first();
    if (!fila) return { code: "server_error" };
  }

  if (fila.estado === "baja") return { code: "cuenta_inactiva" };
  await visto(env.DB, fila.id);
  return { data: ficha(fila, await abreSesion(env.DB, fila.id), env) };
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

/* ---------- l'avancement : il vit ici, plus seulement dans le navigateur ----------
 *
 * On fusionne, on n'écrase jamais : chaque exercice coché s'ajoute à ce qui est
 * déjà là. Deux appareils peuvent écrire sans que l'un perde le travail de
 * l'autre, et un vieux navigateur qui remonte son localStorage ne défait rien.
 */

const TOPE_LOTE = 100;        // exercices par requête
const TOPE_VIA = 300;         // longueur du chemin d'une leçon
const TOPE_EJ = 120;          // longueur de l'identifiant d'un exercice
const TOPE_FALLOS = 20;       // réponses fausses gardées pour un exercice
const TOPE_TEXTO = 200;

function recorta(v, n) {
  return typeof v === "string" ? v.trim().slice(0, n) : "";
}
function objeto(s) {
  try {
    const o = JSON.parse(s || "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch (e) { return {}; }
}
function listaFallos(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, TOPE_FALLOS).map((x) => recorta(x == null ? "" : String(x), 120));
}

/** L'élève derrière un jeton de session, ou null. Une seule requête. */
async function porJeton(env, jeton) {
  if (!/^[0-9a-f]{64}$/.test(typeof jeton === "string" ? jeton : "")) return null;
  const fila = await env.DB.prepare(
    `SELECT a.id FROM sesion s JOIN alumno a ON a.id = s.alumno_id
      WHERE s.hash = ?1 AND s.expira > datetime('now') AND a.estado <> 'baja'`)
    .bind(await sha256(jeton)).first();
  return fila || null;
}

/** Tout ce que l'élève a déjà fait, dans la forme exacte que les pages lisent. */
export async function leeProgreso(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const a = await porJeton(env, body.sesion);
  if (!a) return { code: "sin_sesion" };
  const r = await env.DB.prepare(
    "SELECT via, titulo, total, hechos, fallos FROM progreso WHERE alumno_id = ?1")
    .bind(a.id).all();
  const progreso = {};
  for (const f of r.results || []) {
    progreso[f.via] = {
      title: f.titulo || "",
      total: f.total || 0,
      reviewed: objeto(f.hechos),
      wrong: objeto(f.fallos),
    };
  }
  return { data: { progreso } };
}

/** Un lot d'exercices cochés : l'état fusionné, et une ligne d'histoire chacun. */
export async function guardaProgreso(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const a = await porJeton(env, body.sesion);
  if (!a) return { code: "sin_sesion" };
  const lote = Array.isArray(body.lote) ? body.lote.slice(0, TOPE_LOTE) : [];
  if (!lote.length) return { data: { ok: true, guardados: 0 } };

  // une seule écriture par leçon, même si vingt exercices arrivent ensemble
  const porVia = new Map();
  const historia = [];
  for (const it of lote) {
    if (!it || typeof it !== "object") continue;
    const via = recorta(it.via, TOPE_VIA);
    const ej = recorta(it.ejercicio, TOPE_EJ);
    if (!via || !ej) continue;
    let g = porVia.get(via);
    if (!g) { g = { titulo: "", total: 0, hechos: {}, fallos: {} }; porVia.set(via, g); }
    const t = recorta(it.titulo, TOPE_TEXTO);
    if (t) g.titulo = t;
    const n = Number(it.total);
    if (Number.isFinite(n) && n > 0 && n < 10000) g.total = Math.max(g.total, Math.floor(n));
    /* Décocher : json_patch efface la clé qu'on lui donne à null. C'est le
       « j'ai fini » qu'on retire, pour qu'un clic de travers se répare. */
    if (it.hecho === false) { g.hechos[ej] = null; g.fallos[ej] = null; continue; }

    const malas = listaFallos(it.fallos);
    g.hechos[ej] = true;
    g.fallos[ej] = malas;
    historia.push([via, ej, malas]);
  }
  if (!porVia.size) return { data: { ok: true, guardados: 0 } };

  // json_patch fusionne les deux objets côté base : pas de lecture d'abord,
  // donc deux appareils qui écrivent en même temps ne se perdent pas.
  const estado = env.DB.prepare(
    `INSERT INTO progreso (alumno_id, via, titulo, total, hechos, fallos, visto)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'))
     ON CONFLICT(alumno_id, via) DO UPDATE SET
       titulo = CASE WHEN ?3 <> '' THEN ?3 ELSE titulo END,
       total  = max(total, ?4),
       hechos = json_patch(hechos, ?5),
       fallos = json_patch(fallos, ?6),
       visto  = datetime('now')`);
  const apunte = env.DB.prepare(
    "INSERT INTO intento (alumno_id, via, ejercicio, fallos, errores) VALUES (?1, ?2, ?3, ?4, ?5)");

  const ordenes = [];
  for (const [via, g] of porVia) {
    ordenes.push(estado.bind(a.id, via, g.titulo, g.total,
      JSON.stringify(g.hechos), JSON.stringify(g.fallos)));
  }
  for (const [via, ej, malas] of historia) {
    ordenes.push(apunte.bind(a.id, via, ej, malas.length,
      malas.length ? JSON.stringify(malas) : null));
  }
  await env.DB.batch(ordenes);
  return { data: { ok: true, guardados: historia.length } };
}

/* ---------- le tableau de la professeure ----------
 *
 * Elle voit ce que la base garde : qui a commencé quoi, qui a fini, qui ne
 * s'est pas connectée depuis trois semaines. Et elle inscrit une nouvelle
 * élève avec son nom et son adresse — pas de code à transmettre, pas de
 * console à ouvrir.
 *
 * Chaque route vérifie elle-même que le jeton est bien le sien : une élève
 * qui devinerait le nom d'une route n'obtiendrait rien.
 */

/* Le niveau n'a pas besoin d'être déclaré nulle part : il est écrit dans le
   chemin de chaque leçon. « /B1.2/Actividades B1.2/06_Le-comparatif.html »
   dit B1.2, et la leçon ouverte le plus récemment dit où elle en est. */
const NIVEL_VIA = /^\/?((?:A1|A2|B1|B2)(?:\.\d+)?)\//;

function nivelDe(via) {
  const m = NIVEL_VIA.exec(String(via || ""));
  if (m) return m[1];
  if (/^\/?Workshops-C1-C2\//.test(via)) return "C1-C2";
  if (/^\/?Workshops-B1-B2\//.test(via)) return "B1-B2";
  return "";
}

/* A1 avant A1.1 avant A1.2 … avant B2.2 : l'ordre des chaînes s'en sort,
   sauf que « A1 » doit précéder « A1.1 », ce qu'il fait déjà. */
function nivelMasAlto(lista) {
  let alto = "";
  for (const n of lista) if (n && n > alto) alto = n;
  return alto;
}

async function profesora(env, jeton) {
  if (!/^[0-9a-f]{64}$/.test(typeof jeton === "string" ? jeton : "")) return null;
  const fila = await env.DB.prepare(
    `SELECT a.id, a.email FROM sesion s JOIN alumno a ON a.id = s.alumno_id
      WHERE s.hash = ?1 AND s.expira > datetime('now') AND a.estado <> 'baja'`)
    .bind(await sha256(jeton)).first();
  if (!fila || !esProfesora(env, fila.email)) return null;
  return fila;
}

/** Toutes les élèves, avec ce que chacune a fait. Une page, trois requêtes. */
export async function listaAlumnas(env, body) {
  if (env && env.DB) await aseguraPlan(env.DB);
  if (!configurado(env)) return { code: "auth_no_configurado" };
  if (!(await profesora(env, body.sesion))) return { code: "sin_permiso" };

  const [gente, resumen, cuenta, caminos] = await Promise.all([
    env.DB.prepare(
      `SELECT id, nombre, email, codigo, estado, google_sub, ultimo_acceso, alta
         FROM alumno ORDER BY nombre COLLATE NOCASE`).all(),
    env.DB.prepare(
      `SELECT alumno_id AS id, COUNT(*) AS lecciones, SUM(total) AS ejercicios,
              MAX(visto) AS ultima,
              SUM(CASE WHEN json_valid(hechos)
                        AND json_extract(hechos, '$."__completa"') IS NOT NULL
                       THEN 1 ELSE 0 END) AS completas
         FROM progreso GROUP BY alumno_id`).all(),
    /* Les exercices cochés, sans compter le « j'ai fini » de la leçon, qui
       vit dans le même objet mais n'est pas un exercice. */
    env.DB.prepare(
      `SELECT p.alumno_id AS id, COUNT(*) AS n
         FROM progreso p,
              json_each(CASE WHEN json_valid(p.hechos) THEN p.hechos ELSE '{}' END) j
        WHERE substr(j.key, 1, 2) <> '__'
        GROUP BY p.alumno_id`).all(),
    /* Toutes les leçons ouvertes, la plus récente d'abord : la première de
       chaque élève donne son niveau du moment, et l'ensemble, son chemin. */
    env.DB.prepare(
      `SELECT alumno_id AS id, via FROM progreso ORDER BY alumno_id, visto DESC`).all(),
  ]);

  const nivelAhora = new Map();
  const nivelesDe = new Map();
  for (const f of caminos.results || []) {
    const n = nivelDe(f.via);
    if (!n) continue;
    if (!nivelAhora.has(f.id)) nivelAhora.set(f.id, n);
    if (!nivelesDe.has(f.id)) nivelesDe.set(f.id, new Set());
    nivelesDe.get(f.id).add(n);
  }

  const porId = new Map();
  for (const f of resumen.results || []) porId.set(f.id, f);
  const hechos = new Map();
  for (const f of cuenta.results || []) hechos.set(f.id, f.n || 0);

  const alumnas = (gente.results || []).map((a) => {
    const r = porId.get(a.id) || {};
    return {
      id: a.id,
      nombre: a.nombre,
      correo: a.email || "",
      codigo: a.codigo,
      estado: a.estado,
      enlazada: Boolean(a.google_sub),
      profesora: esProfesora(env, a.email),
      alta: a.alta || "",
      acceso: a.ultimo_acceso || "",
      lecciones: r.lecciones || 0,
      completas: r.completas || 0,
      ejercicios: r.ejercicios || 0,
      hechos: hechos.get(a.id) || 0,
      ultima: r.ultima || "",
      nivel: nivelAhora.get(a.id) || "",
      niveles: [...(nivelesDe.get(a.id) || [])].sort(),
      alto: nivelMasAlto(nivelesDe.get(a.id) || []),
    };
  });
  return { data: { alumnas } };
}

/** Une élève de plus : son nom et son adresse suffisent. */
export async function altaAlumna(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  if (!(await profesora(env, body.sesion))) return { code: "sin_permiso" };

  const nombre = recorta(body.nombre, TOPE_TEXTO);
  const correo = normCorreo(body.correo);
  if (!nombre) return { code: "falta_nombre" };
  if (correo.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) {
    return { code: "correo_invalido" };
  }
  const ya = await env.DB.prepare("SELECT nombre FROM alumno WHERE lower(email) = ?1")
                         .bind(correo).first();
  if (ya) return { code: "correo_ya_inscrito", detail: ya.nombre };

  const codigo = await codigoLibre(env.DB);
  await env.DB.prepare("INSERT INTO alumno (nombre, codigo, pin, email) VALUES (?1, ?2, ?3, ?4)")
              .bind(nombre, codigo, pinNuevo(), correo).run();
  const f = await env.DB.prepare(
    "SELECT id, nombre, email, codigo, estado FROM alumno WHERE lower(email) = ?1")
    .bind(correo).first();
  return { data: { id: f.id, nombre: f.nombre, correo: f.email, codigo: f.codigo, estado: f.estado } };
}

/** Mettre en pause, faire sortir, faire revenir. « baja » ferme les sessions. */
export async function cambiaEstado(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const prof = await profesora(env, body.sesion);
  if (!prof) return { code: "sin_permiso" };

  const id = Number(body.id);
  const estado = String(body.estado || "");
  if (!Number.isInteger(id) || !["activo", "visitante", "pausa", "baja"].includes(estado)) {
    return { code: "bad_request" };
  }
  if (id === prof.id) return { code: "no_a_ti_misma" };

  await env.DB.prepare("UPDATE alumno SET estado = ?1 WHERE id = ?2").bind(estado, id).run();
  if (estado === "baja") {
    await env.DB.prepare("DELETE FROM sesion WHERE alumno_id = ?1").bind(id).run();
  }
  return { data: { ok: true, id, estado } };
}

/** Dire quel plan une élève a acheté — donc ce que son menu lui ouvre.
 *  Une chaîne vide retire le plan : le menu redevient entier. C'est ce qu'on
 *  met pour la professeure et pour les élèves arrivées avant les plans. */
export async function cambiaPlan(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const prof = await profesora(env, body.sesion);
  if (!prof) return { code: "sin_permiso" };
  await aseguraPlan(env.DB);

  const id = Number(body.id);
  const plan = String(body.plan || "").trim();
  if (!Number.isInteger(id)) return { code: "bad_request" };
  if (plan !== "" && !PLANES.includes(plan)) return { code: "plan_desconocido" };

  await env.DB.prepare("UPDATE alumno SET plan = ?1 WHERE id = ?2").bind(plan, id).run();
  return { data: { ok: true, id, plan } };
}

/** Effacer les visiteuses, pour qu'elles repassent par la porte et disent
 *  leur nom. Deux temps : sans `confirmar`, on répond seulement qui part et
 *  ce qui part avec — c'est ce que la professeure lit avant de dire oui.
 *
 *  On nomme chaque table au lieu de s'en remettre à ON DELETE CASCADE : si
 *  les clés étrangères étaient un jour désactivées, un effacement muet
 *  laisserait derrière lui des lignes orphelines qu'aucune page ne montre. */
export async function purgaVisitantes(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  const prof = await profesora(env, body.sesion);
  if (!prof) return { code: "sin_permiso" };

  const { results } = await env.DB.prepare(
    `SELECT a.id, a.nombre, a.email, a.alta,
            (SELECT COUNT(*) FROM progreso p WHERE p.alumno_id = a.id) AS lecciones
       FROM alumno a
      WHERE a.estado = 'visitante' AND a.id <> ?1
      ORDER BY a.id`).bind(prof.id).all();
  const lista = results || [];

  if (!body.confirmar || !lista.length) {
    return { data: { lista, borradas: 0 } };
  }

  const ids = lista.map((v) => v.id);
  const marcas = ids.map((_, i) => "?" + (i + 1)).join(",");
  for (const tabla of ["sesion", "progreso", "intento"]) {
    await env.DB.prepare(`DELETE FROM ${tabla} WHERE alumno_id IN (${marcas})`)
                .bind(...ids).run();
  }
  try {
    await env.DB.prepare(`DELETE FROM ia WHERE alumno_id IN (${marcas})`)
                .bind(...ids).run();
  } catch (e) {
    /* la table « ia » n'existe que si l'assistant a déjà servi une fois */
  }
  await env.DB.prepare(
    `DELETE FROM alumno WHERE estado = 'visitante' AND id IN (${marcas})`)
    .bind(...ids).run();

  return { data: { lista, borradas: lista.length } };
}

/** Le détail d'une élève : leçon par leçon, ce qui est fait et ce qui a raté. */
export async function detalleAlumna(env, body) {
  if (env && env.DB) await aseguraPlan(env.DB);
  if (!configurado(env)) return { code: "auth_no_configurado" };
  if (!(await profesora(env, body.sesion))) return { code: "sin_permiso" };

  const id = Number(body.id);
  if (!Number.isInteger(id)) return { code: "bad_request" };
  const a = await env.DB.prepare(
    "SELECT id, nombre, email, estado, plan, google_sub, ultimo_acceso FROM alumno WHERE id = ?1")
    .bind(id).first();
  if (!a) return { code: "no_existe" };

  const r = await env.DB.prepare(
    `SELECT via, titulo, total, hechos, fallos, visto FROM progreso
      WHERE alumno_id = ?1 ORDER BY visto DESC`).bind(id).all();

  const lecciones = (r.results || []).map((f) => {
    const h = objeto(f.hechos), mal = objeto(f.fallos);
    const claves = Object.keys(h).filter((k) => k.slice(0, 2) !== "__");
    let fallados = 0, errores = [];
    for (const k of claves) {
      const e = mal[k];
      if (Array.isArray(e) && e.length) { fallados++; errores = errores.concat(e.slice(0, 6)); }
    }
    return {
      via: f.via, titulo: f.titulo || "", total: f.total || 0,
      hechos: claves.length, fallados,
      errores: errores.slice(0, 24),
      completa: Object.prototype.hasOwnProperty.call(h, "__completa"),
      visto: f.visto || "",
    };
  });

  return {
    data: {
      alumna: {
        id: a.id, nombre: a.nombre, correo: a.email || "", estado: a.estado,
        plan: a.plan || "",
        enlazada: Boolean(a.google_sub), acceso: a.ultimo_acceso || "",
        nivel: lecciones.length ? nivelDe(lecciones[0].via) : "",
        alto: nivelMasAlto(lecciones.map((l) => nivelDe(l.via))),
      },
      lecciones,
    },
  };
}

/* ---------- ce que l'élève demande à l'IA, et ce que l'IA répond ----------
 *
 * La professeure veut lire les échanges : c'est là qu'on voit ce qui bloque
 * vraiment, bien mieux que dans un score. On garde donc la question et la
 * réponse, rattachées à l'élève.
 *
 * La table se crée toute seule à la première écriture. Pas de SQL à coller
 * dans une console, pas de migration à lancer : le jour où le Worker se
 * redéploie ailleurs, elle se refait pareil.
 *
 * Rien n'est gardé d'une visiteuse qui n'est pas entrée : sans session, on
 * ne sait pas de qui il s'agit, et on n'écrit pas.
 */

const IA_PREGUNTA = 2000;
const IA_RESPUESTA = 6000;
let tablaIALista = false;

async function aseguraTablaIA(db) {
  if (tablaIALista) return;
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS ia (
       id        INTEGER PRIMARY KEY,
       alumno_id INTEGER NOT NULL REFERENCES alumno(id) ON DELETE CASCADE,
       modo      TEXT    NOT NULL,              -- chat | essai
       via       TEXT    NOT NULL DEFAULT '',
       titulo    TEXT    NOT NULL DEFAULT '',
       pregunta  TEXT    NOT NULL,
       respuesta TEXT    NOT NULL DEFAULT '',
       nivel     TEXT,                          -- pour essai : le niveau rendu
       cuando    TEXT    NOT NULL DEFAULT (datetime('now'))
     )`).run();
  await db.prepare(
    "CREATE INDEX IF NOT EXISTS ia_alumno ON ia(alumno_id, cuando)").run();
  tablaIALista = true;
}

/** Appelée par les routes de l'IA. Silencieuse : un échange perdu ne doit
 *  jamais empêcher une élève d'obtenir sa réponse. */
export async function guardaIA(env, jeton, datos) {
  if (!configurado(env)) return;
  try {
    const a = await porJeton(env, jeton);
    if (!a) return;
    const pregunta = recorta(datos.pregunta, IA_PREGUNTA);
    if (!pregunta) return;
    await aseguraTablaIA(env.DB);
    await env.DB.prepare(
      `INSERT INTO ia (alumno_id, modo, via, titulo, pregunta, respuesta, nivel)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`)
      .bind(a.id,
            recorta(datos.modo, 20) || "chat",
            recorta(datos.via, TOPE_VIA),
            recorta(datos.titulo, TOPE_TEXTO),
            pregunta,
            recorta(datos.respuesta, IA_RESPUESTA),
            recorta(datos.nivel, 40) || null)
      .run();
  } catch (e) {
    console.log("ia:", String(e));
  }
}

/** Les échanges d'une élève, pour la professeure. Les plus récents d'abord. */
export async function leeIA(env, body) {
  if (!configurado(env)) return { code: "auth_no_configurado" };
  if (!(await profesora(env, body.sesion))) return { code: "sin_permiso" };
  const id = Number(body.id);
  if (!Number.isInteger(id)) return { code: "bad_request" };

  await aseguraTablaIA(env.DB);
  const r = await env.DB.prepare(
    `SELECT modo, via, titulo, pregunta, respuesta, nivel, cuando
       FROM ia WHERE alumno_id = ?1 ORDER BY cuando DESC, id DESC LIMIT 60`)
    .bind(id).all();
  return { data: { echanges: r.results || [] } };
}
