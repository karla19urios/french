/* L'achat, et la seule chose qui ouvre la porte.
 *
 * La page « merci pour votre achat » ne prouve rien : on y arrive en tapant
 * l'adresse. Ce qui fait foi, c'est l'avis que Stripe envoie ici, signé — et
 * on ne le croit qu'après avoir refait la signature nous-mêmes.
 *
 * Aucune donnée de carte ne traverse ce fichier, ni le site : le paiement se
 * fait entièrement sur la page de Stripe. Ici n'arrivent qu'un nom, une
 * adresse, un montant et un identifiant.
 */

import { PLANES, aseguraPlan } from "./auth.js";

const TOLERANCIA = 300;        // secondes : un avis plus vieux est rejeté

export function pagoConfigurado(env) {
  return Boolean(env && env.DB && env.STRIPE_WEBHOOK_SECRET);
}

/* ---------- la signature ---------- */

function hexABytes(hex) {
  if (typeof hex !== "string" || hex.length % 2) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    const n = parseInt(hex.substr(i * 2, 2), 16);
    if (Number.isNaN(n)) return null;
    out[i] = n;
  }
  return out;
}

/* Comparer deux signatures avec === laisse fuir, par le temps que met la
   comparaison, l'endroit où elles divergent. On les parcourt entièrement. */
function mismoSecreto(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a[i] ^ b[i];
  return dif === 0;
}

async function hmacHex(secreto, mensaje) {
  const clave = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secreto),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(mensaje));
  return [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Vrai seulement si l'avis vient bien de Stripe et n'est pas vieux.
 *  `cuerpo` doit être le texte reçu, octet pour octet : reparser puis
 *  re-sérialiser le JSON change la chaîne et la signature ne tombe plus. */
export async function firmaValida(cuerpo, cabecera, secreto, ahora) {
  if (typeof cabecera !== "string" || !secreto) return false;
  let t = null;
  const firmas = [];
  for (const trozo of cabecera.split(",")) {
    const i = trozo.indexOf("=");
    if (i < 0) continue;
    const clave = trozo.slice(0, i).trim();
    const valor = trozo.slice(i + 1).trim();
    if (clave === "t") t = valor;
    else if (clave === "v1") firmas.push(valor);
  }
  if (!t || !/^\d+$/.test(t) || !firmas.length) return false;

  const segundos = typeof ahora === "number" ? ahora : Math.floor(Date.now() / 1000);
  if (Math.abs(segundos - Number(t)) > TOLERANCIA) return false;

  const esperada = hexABytes(await hmacHex(secreto, t + "." + cuerpo));
  for (const f of firmas) {
    if (mismoSecreto(esperada, hexABytes(f))) return true;
  }
  return false;
}

/* ---------- ce que l'avis contient ---------- */

function recorta(v, n) {
  return (typeof v === "string" ? v : "").trim().slice(0, n);
}

function normCorreo(v) {
  return typeof v === "string" ? v.trim().toLowerCase() : "";
}

/* L'adresse qui paie n'est pas forcément celle avec laquelle on entre : on
   paie avec l'adresse de la carte, on entre avec son compte Google. Le lien
   de paiement pose donc la question, et c'est cette réponse qui prime. */
export function correoDe(sesion) {
  const campos = (sesion && sesion.custom_fields) || [];
  for (const c of campos) {
    const nombre = (c && c.key) || "";
    if (!/google|correo|courriel|email/i.test(nombre)) continue;
    const dicho = normCorreo(c.text && c.text.value);
    if (dicho.includes("@")) return dicho;
  }
  return normCorreo(sesion && sesion.customer_details && sesion.customer_details.email);
}

/** Quel plan a-t-elle acheté ?
 *
 *  Deux chemins, dans cet ordre. Le premier : une métadonnée `plan` posée sur
 *  le lien de paiement dans Stripe — c'est le plus simple, elle la pose une
 *  fois en créant le lien. Le second, pour les liens déjà créés : une table
 *  { "plink_xxx": "tef-express" } rangée dans STRIPE_PLANES, du côté de
 *  Cloudflare. Rien ne correspond : aucun plan, et le menu reste entier.
 *  Un plan inventé n'est jamais accepté — seuls ceux de la liste passent. */
export function planDe(sesion, env) {
  const meta = (sesion && sesion.metadata) || {};
  const direct = String(meta.plan || "").trim().toLowerCase();
  if (PLANES.includes(direct)) return direct;
  try {
    const tabla = JSON.parse((env && env.STRIPE_PLANES) || "{}");
    const v = String(tabla[String(sesion && sesion.payment_link || "")] || "")
                .trim().toLowerCase();
    if (PLANES.includes(v)) return v;
  } catch (e) { /* table mal écrite : on fait comme s'il n'y en avait pas */ }
  return "";
}

export function nombreDe(sesion) {
  const campos = (sesion && sesion.custom_fields) || [];
  for (const c of campos) {
    if (!/nom|nombre|name/i.test((c && c.key) || "")) continue;
    const dicho = recorta(c.text && c.text.value, 120);
    if (dicho.length >= 2) return dicho;
  }
  return recorta(sesion && sesion.customer_details && sesion.customer_details.name, 120);
}

/* ---------- le registre des achats ---------- */

let tablaLista = false;

async function aseguraTabla(db) {
  if (tablaLista) return;
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS compra (
       evento    TEXT PRIMARY KEY,          -- l'identifiant Stripe : la clé de l'unicité
       sesion    TEXT NOT NULL DEFAULT '',
       email     TEXT NOT NULL DEFAULT '',
       nombre    TEXT NOT NULL DEFAULT '',
       importe   INTEGER NOT NULL DEFAULT 0,
       moneda    TEXT NOT NULL DEFAULT '',
       plan      TEXT,
       alumno_id INTEGER,
       cuando    TEXT NOT NULL DEFAULT (datetime('now'))
     )`).run();
  await db.prepare(
    "CREATE INDEX IF NOT EXISTS compra_email ON compra(email)").run();
  /* `plan` est arrivé après la table : on l'ajoute si elle est plus vieille.
     Déjà là, SQLite refuse, et c'est la bonne réponse. */
  try {
    await db.prepare("ALTER TABLE compra ADD COLUMN plan TEXT").run();
  } catch (e) { /* la colonne existe */ }
  tablaLista = true;
}

/* Les mêmes règles que pour une élève inscrite à la main : un code et un PIN
   existent, même si plus personne ne s'en sert, parce que toute la base les
   suppose présents. */
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // sans I, O, 0 ni 1

async function codigoLibre(db) {
  for (let intento = 0; intento < 12; intento++) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const codigo = [...bytes].map((b) => ALFABETO[b % ALFABETO.length]).join("");
    const ya = await db.prepare("SELECT 1 FROM alumno WHERE codigo = ?1").bind(codigo).first();
    if (!ya) return codigo;
  }
  return "C" + Date.now().toString(36).toUpperCase().slice(-5);
}

function pinNuevo() {
  const b = new Uint8Array(2);
  crypto.getRandomValues(b);
  return String(((b[0] << 8 | b[1]) % 10000)).padStart(4, "0");
}

/* ---------- l'avis lui-même ---------- */

/** Stripe attend un 200 pour considérer l'avis remis. On ne le donne qu'une
 *  fois la place de l'élève réellement inscrite : un 500 fait réessayer
 *  Stripe, et c'est exactement ce qu'on veut si la base a flanché. */
export async function recibeStripe(request, env) {
  if (!pagoConfigurado(env)) return new Response("pago_no_configurado", { status: 503 });

  const cuerpo = await request.text();                 // texte brut, jamais reparsé-resérialisé
  const cabecera = request.headers.get("Stripe-Signature") || "";
  if (!(await firmaValida(cuerpo, cabecera, env.STRIPE_WEBHOOK_SECRET))) {
    return new Response("firma_invalida", { status: 400 });
  }

  let evento;
  try { evento = JSON.parse(cuerpo); } catch (e) { return new Response("json", { status: 400 }); }
  if (!evento || typeof evento !== "object" || !evento.id) {
    return new Response("evento", { status: 400 });
  }

  /* Tout ce qui n'ouvre pas de porte est accepté sans rien faire : répondre
     autre chose ferait réessayer Stripe indéfiniment. */
  if (evento.type !== "checkout.session.completed") return new Response("ok", { status: 200 });

  const sesion = (evento.data && evento.data.object) || {};
  if (sesion.payment_status !== "paid") return new Response("ok", { status: 200 });

  const correo = correoDe(sesion);
  const plan = planDe(sesion, env);
  await aseguraTabla(env.DB);
  await aseguraPlan(env.DB);        // la colonne `plan` d'alumno

  /* La barrière contre le double. Stripe renvoie le même avis quand il n'est
     pas sûr d'avoir été entendu ; la clé primaire fait que le deuxième ne
     s'écrit pas, et on s'arrête là. */
  const puesto = await env.DB.prepare(
    `INSERT OR IGNORE INTO compra (evento, sesion, email, nombre, importe, moneda, plan)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`)
    .bind(evento.id, recorta(sesion.id, 80), correo, nombreDe(sesion),
          Number(sesion.amount_total) || 0, recorta(sesion.currency, 8), plan).run();
  if (!puesto || !puesto.meta || puesto.meta.changes !== 1) {
    return new Response("ok", { status: 200 });        // déjà traité
  }

  if (!correo || !correo.includes("@")) {
    /* Payé, mais sans adresse exploitable : l'achat est gardé, la place sera
       ouverte à la main depuis le tableau. Mieux vaut cela qu'un 500 qui
       ferait réessayer Stripe sans fin. */
    return new Response("ok", { status: 200 });
  }

  let fila = await env.DB.prepare("SELECT * FROM alumno WHERE lower(email) = ?1")
                         .bind(correo).first();
  if (fila) {
    /* Elle existait déjà : on rouvre, et on ne remplace son plan que si cet
       achat en nomme un — sinon un achat sans plan effacerait le sien. */
    if (plan) {
      await env.DB.prepare("UPDATE alumno SET estado = 'activo', plan = ?2 WHERE id = ?1")
                  .bind(fila.id, plan).run();
    } else {
      await env.DB.prepare("UPDATE alumno SET estado = 'activo' WHERE id = ?1")
                  .bind(fila.id).run();
    }
  } else {
    const nombre = nombreDe(sesion) || correo.split("@")[0];
    try {
      await env.DB.prepare(
        "INSERT INTO alumno (nombre, codigo, pin, email, plan) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(nombre.slice(0, 120), await codigoLibre(env.DB), pinNuevo(), correo, plan).run();
    } catch (e) {
      /* deux avis au même instant : la contrainte d'unicité a parlé */
    }
    fila = await env.DB.prepare("SELECT * FROM alumno WHERE lower(email) = ?1")
                       .bind(correo).first();
  }

  if (fila) {
    await env.DB.prepare("UPDATE compra SET alumno_id = ?1 WHERE evento = ?2")
                .bind(fila.id, evento.id).run();
  }
  return new Response("ok", { status: 200 });
}
