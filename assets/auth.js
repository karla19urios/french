/* « Continuer avec Google » sur le portail du cours.
 *
 * Se charge dans le <head>, avant le portail en ligne de la page. Quand la
 * session est déjà ouverte, elle ouvre la page tout de suite, sans réseau et
 * sans clignotement : le reste du site ne voit aucune différence.
 *
 * Le code et le PIN restent là, en dessous : ils relient un compte Google à
 * une élève la première fois, et dépannent tant que tout le monde n'est pas
 * passé. Rien ne casse si le Worker n'a pas encore sa base ou son client Google.
 */
(function () {
  "use strict";

  var API = "https://french-ia.karlauriostegui-ua.workers.dev";
  var GSI = "https://accounts.google.com/gsi/client";
  var LLAVE_PORTON = "frenchSiteAuth_v2";   // ce que le portail de la page lit déjà
  var LLAVE_FICHA = "auth_alumno_v1";       // sessionStorage : l'élève, pour cette visite
  var LLAVE_JETON = "auth_sesion_v1";       // localStorage : la session, pour des semaines
  var LLAVE_CONFIG = "auth_config_v1";

  function leeSesion(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ponSesion(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function quitaSesion(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  function leeLocal(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ponLocal(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function quitaLocal(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function pide(mode, extra) {
    var cuerpo = { mode: mode };
    for (var k in extra) cuerpo[k] = extra[k];
    return fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }).then(function (r) { return r.json(); }).catch(function () { return { code: "sin_red" }; });
  }

  /* ---------- ouvrir la page ---------- */

  var abierto = false;
  var jetonActual = null;
  function abre(ficha) {
    abierto = true;
    window.__ALUMNA = { nombre: ficha.nombre, codigo: ficha.codigo };
    jetonActual = ficha.sesion || leeLocal(LLAVE_JETON) || null;
    // le portail de la page accepte un code connu : on le lui donne et il
    // s'ouvre tout seul, avec son suivi intact.
    ponSesion(LLAVE_PORTON, ficha.codigo + "|" + ficha.pin);
    var d = document.documentElement;
    d.classList.add("site-gate-unlocked");
    if (!document.getElementById("auth-oculta-porton")) {
      var st = document.createElement("style");
      st.id = "auth-oculta-porton";
      st.textContent = "#site-gate-overlay{display:none!important}";
      (document.head || d).appendChild(st);
    }
    cuandoListo(function () {
      var ov = document.getElementById("site-gate-overlay");
      if (ov) ov.remove();
      document.documentElement.style.overflow = "";
      aseguraSuivi(ficha.codigo);
      ponSalida(ficha);
    });
    sincroniza(ficha.codigo);
  }

  function cuandoListo(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  /* ---------- le suivi, pour une élève dont le code n'est pas dans la page ---------- */

  /* Les pages portent encore la liste des codes en dur. Une élève inscrite
     après coup n'y est pas, donc le __gtMark de la page se tait. On le remplace
     par le même, écrit au même endroit et dans la même forme : estudiantes.html
     et le reste n'ont rien à apprendre. */
  function aseguraSuivi(codigo) {
    var marcas = document.querySelectorAll("[data-check]").length;
    if (!marcas) return;
    var llave = "progress_" + codigo;
    var via = location.pathname;
    try { via = decodeURIComponent(via); } catch (e) {}

    /* On arrive avant le portail de la page — notre écouteur est posé dans le
       <head>, le sien dans le corps — donc on pose toujours le nôtre. Pour une
       élève déjà dans la liste en dur, les deux écrivent la même chose au même
       endroit ; pour une élève arrivée après, seul le nôtre écrit. */
    function carga() { try { return JSON.parse(leeLocal(llave) || "{}"); } catch (e) { return {}; } }
    function guarda(d) { ponLocal(llave, JSON.stringify(d)); }
    function ficha(d) {
      if (!d[via]) d[via] = { title: document.title, total: marcas, reviewed: {}, wrong: {} };
      d[via].title = document.title;
      d[via].total = marcas;
      return d[via];
    }
    var d = carga(); ficha(d); guarda(d);
    window.__gtMark = function (ejercicio, fallos) {
      var d = carga(), f = ficha(d);
      f.reviewed[ejercicio] = true;
      f.wrong[ejercicio] = fallos || [];
      guarda(d);
      encola({ via: via, titulo: document.title, total: marcas,
               ejercicio: ejercicio, fallos: fallos || [] });
    };
  }

  /* ---------- le même suivi, mais gardé sur le serveur ----------
   *
   * localStorage reste la vérité de l'instant : il est instantané et il marche
   * hors ligne. Le serveur en est la copie durable — c'est lui qui suivra
   * l'élève d'un téléphone à un ordinateur, et qui survivra au changement de
   * domaine, où localStorage, lui, serait reparti de zéro.
   *
   * On ne perd jamais rien : à l'ouverture on mélange les deux côtés exercice
   * par exercice, et ce que le serveur ignore encore part dans la file.
   */

  var cola = [];                 // exercices en attente d'envoi
  var TOPE_COLA = 1200;
  var temporizador = null;

  function llaveProg(codigo) { return "progress_" + codigo; }
  function cargaProg(codigo) {
    try { return JSON.parse(leeLocal(llaveProg(codigo)) || "{}"); } catch (e) { return {}; }
  }

  function encola(item) {
    if (!jetonActual) return;
    cola.push(item);
    if (cola.length > TOPE_COLA) cola = cola.slice(-TOPE_COLA);
    if (temporizador) clearTimeout(temporizador);
    temporizador = setTimeout(vacia, 1500);    // on groupe : un envoi, pas dix
  }

  function vacia() {
    temporizador = null;
    if (!jetonActual || !cola.length) return;
    var lote = cola.slice(0, 100);
    cola = cola.slice(100);
    pide("auth_progreso_guardar", { sesion: jetonActual, lote: lote }).then(function (r) {
      if (r && r.code === "sin_sesion") {       // le jeton a expiré : on arrête là
        jetonActual = null; cola = [];
        return;
      }
      if (!r || !r.data) {                      // panne ou coupure : on garde pour plus tard
        cola = lote.concat(cola).slice(0, TOPE_COLA);
        return;
      }
      if (cola.length) vacia();
    });
  }

  /* L'onglet se ferme : sendBeacon part même pendant le déchargement. */
  function alCerrar() {
    if (!jetonActual || !cola.length) return;
    var cuerpo = JSON.stringify({
      mode: "auth_progreso_guardar", sesion: jetonActual, lote: cola.slice(0, 100),
    });
    try {
      if (navigator.sendBeacon &&
          navigator.sendBeacon(API, new Blob([cuerpo], { type: "text/plain;charset=UTF-8" }))) {
        cola = cola.slice(100);
      }
    } catch (e) {}
  }
  window.addEventListener("pagehide", alCerrar);

  /* Les deux côtés, fondus exercice par exercice. Rend ce qui manque au serveur. */
  function fusiona(codigo, remoto) {
    var local = cargaProg(codigo), cambio = false, falta = [], via, ej;
    for (via in remoto) {
      var r = remoto[via], l = local[via];
      if (!l) {
        l = local[via] = { title: r.title || "", total: r.total || 0, reviewed: {}, wrong: {} };
        cambio = true;
      }
      if (!l.reviewed) { l.reviewed = {}; cambio = true; }
      if (!l.wrong) { l.wrong = {}; cambio = true; }
      if (!l.title && r.title) { l.title = r.title; cambio = true; }
      if (!l.total && r.total) { l.total = r.total; cambio = true; }
      for (ej in (r.reviewed || {})) {
        if (!l.reviewed[ej]) {
          l.reviewed[ej] = true;
          l.wrong[ej] = (r.wrong || {})[ej] || [];
          cambio = true;
        }
      }
    }
    for (via in local) {
      var li = local[via], ri = remoto[via];
      for (ej in (li.reviewed || {})) {
        if (!ri || !(ri.reviewed || {})[ej]) {
          falta.push({ via: via, titulo: li.title || "", total: li.total || 0,
                       ejercicio: ej, fallos: (li.wrong || {})[ej] || [] });
        }
      }
    }
    if (cambio) ponLocal(llaveProg(codigo), JSON.stringify(local));
    return falta;
  }

  function sincroniza(codigo) {
    if (!jetonActual) return;
    pide("auth_progreso_leer", { sesion: jetonActual }).then(function (r) {
      if (!r || !r.data || !r.data.progreso) return;
      var falta = fusiona(codigo, r.data.progreso);
      for (var i = 0; i < falta.length && cola.length < TOPE_COLA; i++) cola.push(falta[i]);
      if (cola.length) vacia();
    });
  }

  /* ---------- sortir ---------- */

  function ponSalida(ficha) {
    if (document.getElementById("auth-salir")) return;
    var a = document.createElement("button");
    a.id = "auth-salir";
    a.type = "button";
    a.title = (ficha.nombre || "") + " — fermer la session";
    a.textContent = "⎋";
    a.setAttribute("aria-label", "Fermer la session");
    a.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:2147482000;width:30px;height:30px;" +
      "border-radius:50%;border:1px solid rgba(128,128,128,.35);background:rgba(128,128,128,.14);" +
      "color:inherit;font:600 14px/1 system-ui,sans-serif;cursor:pointer;opacity:.45";
    a.addEventListener("mouseenter", function () { a.style.opacity = "1"; });
    a.addEventListener("mouseleave", function () { a.style.opacity = ".45"; });
    a.addEventListener("click", function () {
      alCerrar();                                  // ce qui attendait encore
      var j = leeLocal(LLAVE_JETON);
      quitaLocal(LLAVE_JETON); quitaSesion(LLAVE_FICHA); quitaSesion(LLAVE_PORTON);
      if (j) pide("auth_salir", { sesion: j });
      try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
      location.reload();
    });
    document.body.appendChild(a);
  }

  /* ---------- le bouton Google dans le portail ---------- */

  var T = {
    titulo: "Entre avec ton compte Google.",
    vincular: "Une seule fois : entre le code et le PIN que tu utilises d'habitude, pour relier ton compte.",
    malcodigo: "Code ou PIN incorrect.",
    yavinculado: "Ce compte est déjà relié à une autre élève. Écris à ta professeure.",
    inactiva: "Ce compte n'est plus actif. Écris à ta professeure.",
    correoUsado: "Cette adresse Google est déjà utilisée par une autre élève.",
    sinRed: "Pas de connexion. Réessaie, ou entre avec ton code.",
  };

  function aviso(txt) {
    var e = document.getElementById("site-gate-err");
    if (!e) return;
    e.textContent = txt;
    e.style.display = "block";
  }

  function pintaBoton(clientId) {
    var caja = document.querySelector("#site-gate-overlay > div");
    var campoCodigo = document.getElementById("site-gate-code");
    if (!caja || !campoCodigo) return;

    var zona = document.createElement("div");
    zona.style.cssText = "margin:0 0 1.5rem";
    var hueco = document.createElement("div");
    hueco.id = "auth-google-boton";
    hueco.style.cssText = "display:flex;justify-content:center;min-height:44px";
    var raya = document.createElement("div");
    raya.style.cssText = "display:flex;align-items:center;gap:.8rem;margin:1.4rem 0 .2rem;color:#7E82B0;font-size:.95rem";
    raya.innerHTML = '<span style="flex:1;height:1px;background:#3F4278"></span>' +
                     '<span>ou avec ton code</span>' +
                     '<span style="flex:1;height:1px;background:#3F4278"></span>';
    zona.appendChild(hueco); zona.appendChild(raya);
    campoCodigo.parentNode.insertBefore(zona, campoCodigo);

    var intro = caja.querySelector("p:nth-of-type(2)");
    if (intro) intro.textContent = T.titulo;

    var sc = document.createElement("script");
    sc.src = GSI; sc.async = true; sc.defer = true;
    sc.onload = function () {
      try {
        google.accounts.id.initialize({
          client_id: clientId,
          callback: llegaCredencial,
          auto_select: true,
          cancel_on_tap_outside: false,
          use_fedcm_for_prompt: true,
        });
        google.accounts.id.renderButton(hueco, {
          theme: "filled_blue", size: "large", shape: "pill",
          text: "continue_with", width: 320, locale: "fr",
        });
        google.accounts.id.prompt();
      } catch (e) { zona.style.display = "none"; }
    };
    sc.onerror = function () { zona.style.display = "none"; };
    document.head.appendChild(sc);
  }

  /* ---------- relier un compte à une élève qui existe déjà ---------- */

  var credencialEnMano = null;

  function pideVincular(nombre) {
    credencialEnMano = credencialEnMano || null;
    var caja = document.querySelector("#site-gate-overlay > div");
    var zona = document.getElementById("auth-google-boton");
    if (zona && zona.parentNode) zona.parentNode.style.display = "none";
    var intro = caja && caja.querySelector("p:nth-of-type(2)");
    if (intro) intro.textContent = (nombre ? nombre + " — " : "") + T.vincular;
    var btn = document.getElementById("site-gate-btn");
    if (btn) {
      btn.textContent = "Relier mon compte";
      var nuevo = btn.cloneNode(true);               // on détache le gestionnaire du portail
      btn.parentNode.replaceChild(nuevo, btn);
      nuevo.addEventListener("click", enviaVinculo);
    }
    var pin = document.getElementById("site-gate-pin");
    if (pin) pin.addEventListener("keydown", function (e) {
      if (e.key === "Enter") document.getElementById("site-gate-btn").click();
    });
    var code = document.getElementById("site-gate-code");
    if (code) code.focus();
  }

  function enviaVinculo() {
    var codigo = (document.getElementById("site-gate-code") || {}).value || "";
    var pin = (document.getElementById("site-gate-pin") || {}).value || "";
    pide("auth_vincular", { credential: credencialEnMano, codigo: codigo, pin: pin }).then(recibe);
  }

  function llegaCredencial(resp) {
    credencialEnMano = resp && resp.credential;
    if (!credencialEnMano) return;
    pide("auth_google", { credential: credencialEnMano }).then(recibe);
  }

  function recibe(r) {
    var d = r && r.data;
    if (d && d.estado === "vincular") return pideVincular(d.nombre);
    if (d && d.codigo) {
      if (d.sesion) ponLocal(LLAVE_JETON, d.sesion);
      ponSesion(LLAVE_FICHA, JSON.stringify(d));
      return abre(d);
    }
    var c = r && r.code;
    aviso(c === "codigo_incorrecto" ? T.malcodigo
        : c === "ya_vinculado" ? T.yavinculado
        : c === "cuenta_inactiva" ? T.inactiva
        : c === "email_ya_usado" ? T.correoUsado
        : c === "sin_red" ? T.sinRed
        : T.sinRed);
  }

  /* ---------- au chargement ---------- */

  // 1. la visite en cours a déjà son élève : on ouvre sans réseau, sans clignoter
  var guardada = leeSesion(LLAVE_FICHA);
  if (guardada) {
    try { abre(JSON.parse(guardada)); } catch (e) { quitaSesion(LLAVE_FICHA); }
  }

  // 2. sinon, le jeton gardé depuis l'autre jour suffit : une requête, pas Google
  if (!abierto) {
    var jeton = leeLocal(LLAVE_JETON);
    if (jeton) {
      pide("auth_sesion", { sesion: jeton }).then(function (r) {
        if (r && r.data && r.data.codigo) {
          ponSesion(LLAVE_FICHA, JSON.stringify(r.data));
          if (!abierto) abre(r.data);
          return;
        }
        if (r && (r.code === "sin_sesion" || r.code === "cuenta_inactiva")) quitaLocal(LLAVE_JETON);
        arrancaBoton();
      });
    } else {
      arrancaBoton();
    }
  }

  // 3. ni l'un ni l'autre : le bouton Google, au-dessus du code
  function arrancaBoton() {
    if (abierto) return;
    var cfg = leeSesion(LLAVE_CONFIG);
    if (cfg) {
      try { cfg = JSON.parse(cfg); } catch (e) { cfg = null; }
      if (cfg && cfg.client_id) return cuandoListo(function () { pintaBoton(cfg.client_id); });
      return;                                  // configuré comme absent : juste le code
    }
    pide("auth_config", {}).then(function (r) {
      var c = (r && r.data) || {};
      ponSesion(LLAVE_CONFIG, JSON.stringify(c));
      if (c.listo && c.client_id) cuandoListo(function () { pintaBoton(c.client_id); });
    });
  }
})();
