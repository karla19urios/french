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

    /* Ce dont la page de suivi a besoin pour parler au serveur elle-même.
       L'événement sert aux pages chargées avant nous ; celles qui arrivent
       après trouvent window.__AUTH déjà posé et n'attendent rien. */
    window.__AUTH = {
      ficha: ficha,
      sesion: function () { return jetonActual; },
      pide: pide,
    };
    try {
      document.dispatchEvent(new CustomEvent("auth:abierta", { detail: ficha }));
    } catch (e) {}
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
      ponRincon(ficha);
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

  /* ---------- le tiroir du compte ----------
   *
   * En haut à gauche, trois traits ; on clique, un tiroir glisse depuis le
   * bord — son nom, son adresse, puis deux gestes : aller voir où elle en
   * est, ou fermer la session.
   *
   * Pourquoi un tiroir et pas une bulle : les pages de leçon ont déjà une
   * barre chargée en haut, et un panneau qui descend d'un coin se pose
   * forcément sur quelque chose. Celui-ci vient du bord, par-dessus un
   * voile, et ne dispute sa place à rien.
   */

  var T_COIN = { inicio: "Accueil", aprende: "Mon apprentissage",
                 progreso: "Mon progrès", salir: "Fermer la session", menu: "Menu" };

  function traduceCoin() {
    if (!window.I18N || !window.I18N.add) return;
    window.I18N.add({
      "Accueil": {
        es: "Inicio", en: "Home", fr: "Accueil",
        de: "Startseite", ko: "홈", zh: "首页"
      },
      "Mon apprentissage": {
        es: "Mi aprendizaje", en: "My learning", fr: "Mon apprentissage",
        de: "Mein Lernen", ko: "학습 홈", zh: "我的学习"
      },
      "Mon progrès": {
        es: "Mi progreso", en: "My progress", fr: "Mon progrès",
        de: "Mein Fortschritt", ko: "내 학습 현황", zh: "我的学习进度"
      },
      "Fermer la session": {
        es: "Cerrar sesión", en: "Sign out", fr: "Fermer la session",
        de: "Abmelden", ko: "로그아웃", zh: "退出登录"
      }
    });
  }

  function inicialDe(nombre) {
    var t = String(nombre || "").trim();
    return (t ? t[0] : "?").toUpperCase();
  }

  /* Des traits, pas des émojis : un émoji arrive en couleur, à une taille que
     le système choisit, et jure à côté du texte. */
  var DIBUJOS = {
    inicio: "M3.5 10.5 12 4l8.5 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-6V20H4.5a1 1 0 0 1-1-1z",
    aprende: "M12 6.5a2.5 2.5 0 0 0-2.5-2.5H4.5v13H10a2 2 0 0 1 2 2m0-12.5a2.5 2.5 0 0 1 2.5-2.5h5v13H14a2 2 0 0 0-2 2m0-12.5V19",
    progreso: "M4 19h16M7.5 16V9.5M12 16V5M16.5 16v-4.5",
    salir: "M9 4.5H5.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1H9M15.5 15.5l3.5-3.5-3.5-3.5M19 12H9",
    menu: "M4 7h16M4 12h16M4 17h16",
  };

  function trazoSVG(d, tamano, color) {
    var ico = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    ico.setAttribute("viewBox", "0 0 24 24");
    ico.setAttribute("width", tamano); ico.setAttribute("height", tamano);
    ico.setAttribute("aria-hidden", "true");
    ico.setAttribute("fill", "none");
    ico.setAttribute("stroke", color);
    ico.setAttribute("stroke-width", "1.7");
    ico.setAttribute("stroke-linecap", "round");
    ico.setAttribute("stroke-linejoin", "round");
    var tr = document.createElementNS("http://www.w3.org/2000/svg", "path");
    tr.setAttribute("d", d);
    ico.appendChild(tr);
    return ico;
  }

  function filaCajon(etiqueta, trazo) {
    var b = document.createElement("button");
    b.type = "button";
    b.style.cssText = "display:flex;align-items:center;gap:1.5rem;width:100%;box-sizing:border-box;" +
      "padding:0 .9rem;height:44px;border:none;border-radius:10px;background:transparent;" +
      "color:#F1F1F1;cursor:pointer;text-align:left;" +
      "font:400 .95rem/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    b.addEventListener("mouseenter", function () { b.style.background = "#272727"; });
    b.addEventListener("mouseleave", function () { b.style.background = "transparent"; });
    b.addEventListener("focus", function () { b.style.background = "#272727"; });
    b.addEventListener("blur", function () { b.style.background = "transparent"; });
    var ico = trazoSVG(trazo, "22", "#F1F1F1");
    ico.style.cssText = "flex:0 0 22px";
    var txt = document.createElement("span");
    txt.textContent = etiqueta;                 // seul ce nœud-ci est traduit
    b.appendChild(ico); b.appendChild(txt);
    return b;
  }

  function botonTresTrazos(etiqueta) {
    var b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", etiqueta);
    b.style.cssText = "width:40px;height:40px;border-radius:50%;cursor:pointer;padding:0;" +
      "display:flex;align-items:center;justify-content:center;box-sizing:border-box;" +
      "border:1px solid rgba(255,255,255,.16);background:rgba(15,15,15,.82);color:#F1F1F1";
    b.appendChild(trazoSVG(DIBUJOS.menu, "22", "#F1F1F1"));
    return b;
  }

  function ponRincon(ficha) {
    if (document.getElementById("auth-rincon")) return;
    if (!document.body) return;

    /* les trois traits, en haut à gauche */
    var raiz = document.createElement("div");
    raiz.id = "auth-rincon";
    raiz.style.cssText = "position:fixed;top:12px;left:12px;z-index:2147483100;" +
      "font:400 1rem/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    var abrir = botonTresTrazos(T_COIN.menu);
    abrir.setAttribute("aria-haspopup", "true");
    abrir.setAttribute("aria-expanded", "false");
    abrir.title = ficha.nombre || "";
    raiz.appendChild(abrir);

    /* le voile */
    var velo = document.createElement("div");
    velo.id = "auth-velo";
    velo.hidden = true;
    velo.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:2147483150";

    /* le tiroir */
    var cajon = document.createElement("div");
    cajon.id = "auth-cajon";
    cajon.setAttribute("role", "dialog");
    cajon.setAttribute("aria-modal", "true");
    cajon.setAttribute("aria-label", ficha.nombre || "Compte");
    cajon.hidden = true;
    cajon.style.cssText = "position:fixed;top:0;left:0;bottom:0;width:min(270px,82vw);" +
      "box-sizing:border-box;background:#0F0F0F;color:#F1F1F1;z-index:2147483200;" +
      "padding:12px;overflow-y:auto;box-shadow:2px 0 24px rgba(0,0,0,.5);" +
      "font:400 1rem/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

    var cerrarTrazos = botonTresTrazos(T_COIN.menu);
    cerrarTrazos.style.border = "none";
    cerrarTrazos.style.background = "transparent";
    cerrarTrazos.style.margin = "0 0 .6rem";

    /* qui est connectée : la même ligne que partout, avatar, nom, adresse */
    var quien = document.createElement("div");
    quien.style.cssText = "display:flex;align-items:center;gap:.85rem;padding:.3rem .9rem 1rem";
    var disco = document.createElement("div");
    disco.setAttribute("aria-hidden", "true");
    disco.textContent = inicialDe(ficha.nombre);
    /* « line-height » ne centre pas : dans une ligne, c'est la ligne de base
       de la police qui décide, et la lettre monte. La boîte, elle, centre. */
    disco.style.cssText = "flex:0 0 40px;width:40px;height:40px;border-radius:50%;" +
      "background:#378EF6;color:#fff;font:600 1.1rem/1 inherit;" +
      "display:flex;align-items:center;justify-content:center";
    var textos = document.createElement("div");
    textos.style.cssText = "min-width:0";
    var nom = document.createElement("div");
    nom.textContent = ficha.nombre || "";
    nom.style.cssText = "font-size:1rem;font-weight:500;overflow:hidden;" +
      "text-overflow:ellipsis;white-space:nowrap";
    var sous = document.createElement("div");
    sous.textContent = ficha.correo || ficha.codigo || "";
    sous.style.cssText = "font-size:.82rem;color:#AAA;overflow:hidden;" +
      "text-overflow:ellipsis;white-space:nowrap";
    textos.appendChild(nom); textos.appendChild(sous);
    quien.appendChild(disco); quien.appendChild(textos);

    var raya = document.createElement("div");
    raya.style.cssText = "height:1px;background:#303030;margin:0 0 .6rem";

    var inicio = filaCajon(T_COIN.inicio, DIBUJOS.inicio);
    inicio.addEventListener("click", function () {
      location.href = "/plateforme.html";       // « Te damos la bienvenida »
    });

    var volver = filaCajon(T_COIN.aprende, DIBUJOS.aprende);
    volver.addEventListener("click", function () {
      location.href = "/niveaux.html";          // « Elige tu nivel »
    });

    var verProgreso = filaCajon(T_COIN.progreso, DIBUJOS.progreso);
    verProgreso.addEventListener("click", function () {
      location.href = "/estudiantes.html";
    });

    var cerrar = filaCajon(T_COIN.salir, DIBUJOS.salir);
    cerrar.addEventListener("click", function () {
      cerrar.disabled = true;
      alCerrar();                                  // ce qui attendait encore
      var j = leeLocal(LLAVE_JETON);
      quitaLocal(LLAVE_JETON); quitaSesion(LLAVE_FICHA); quitaSesion(LLAVE_PORTON);
      if (j) pide("auth_salir", { sesion: j });
      try {
        if (window.google && google.accounts && google.accounts.id) {
          google.accounts.id.disableAutoSelect();
        }
      } catch (e) {}
      location.reload();
    });

    cajon.appendChild(cerrarTrazos);
    cajon.appendChild(quien);
    cajon.appendChild(raya);
    /* Une porte qui mène là où l'on se tient déjà n'est pas une porte : sur la
       page d'accueil des cours, et sur la page de suivi, on ôte la ligne qui
       y renvoie. */
    if (!/plateforme\.html$/.test(location.pathname)) cajon.appendChild(inicio);
    if (!/niveaux\.html$/.test(location.pathname)) cajon.appendChild(volver);
    if (!/estudiantes\.html$/.test(location.pathname)) cajon.appendChild(verProgreso);
    cajon.appendChild(cerrar);

    function muestra(abre) {
      cajon.hidden = !abre;
      velo.hidden = !abre;
      abrir.setAttribute("aria-expanded", abre ? "true" : "false");
      if (abre) cerrarTrazos.focus(); else abrir.focus();
    }
    abrir.addEventListener("click", function (e) { e.stopPropagation(); muestra(cajon.hidden); });
    cerrarTrazos.addEventListener("click", function () { muestra(false); });
    velo.addEventListener("click", function () { muestra(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !cajon.hidden) muestra(false);
    });

    document.body.appendChild(raiz);
    document.body.appendChild(velo);
    document.body.appendChild(cajon);
    coloca(raiz);
    traduceCoin();

    window.addEventListener("resize", vigilaRincon);
    setTimeout(vigilaRincon, 400);
    setTimeout(vigilaRincon, 1500);
  }

  /* Le haut de la page ne nous appartient pas : les leçons y posent une barre
     collante avec le score, le site y fixe le sélecteur de langue. On mesure
     ce qui est déjà là, à gauche, et on se range juste en dessous. */
  function coloca(raiz) {
    raiz.style.left = "12px";
    raiz.style.top = (bajoLoQueGene() || 12) + "px";
  }

  function bajoLoQueGene() {
    var abajo = 0;
    var todos;
    try { todos = document.body.querySelectorAll("*"); } catch (e) { return 0; }
    var tope = Math.min(todos.length, 1500);
    for (var i = 0; i < tope; i++) {
      var e = todos[i];
      if (esNuestro(e)) continue;
      var est;
      try { est = window.getComputedStyle(e); } catch (x) { continue; }
      if (est.position !== "fixed" && est.position !== "sticky") continue;
      var r = e.getBoundingClientRect();
      if (!r.height || r.top > 90 || r.bottom <= 0) continue;
      if (r.left > 320) continue;                 // à droite : ce n'est pas notre bord
      /* Un voile ou un panneau qui tient toute la hauteur n'est pas une barre
         du haut : s'en servir de repère nous enverrait au bas de l'écran. */
      if (r.height > 200) continue;
      if (r.bottom > abajo) abajo = r.bottom;
    }
    return abajo ? Math.round(abajo + 8) : 0;
  }

  /* Nos propres éléments ne doivent pas se mesurer eux-mêmes — le voile le
     premier, qui couvre l'écran entier quand le tiroir est ouvert. */
  function esNuestro(e) {
    for (var p = e; p; p = p.parentNode) {
      if (p.id === "auth-rincon" || p.id === "auth-cajon" || p.id === "auth-velo") return true;
    }
    return false;
  }

  function vigilaRincon() {
    var raiz = document.getElementById("auth-rincon");
    if (raiz) coloca(raiz);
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
    bienvenida: "Bienvenue ! Sous quel nom veux-tu apparaître ?",
    tuNombre: "Ton prénom et ton nom",
    entrar: "Entrer",
    faltaNombre: "Écris ton nom pour continuer.",
    cerrado: "Les inscriptions sont fermées. Écris à ta professeure.",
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

  /* Première visite, porte ouverte : elle a un compte Google valable, mais
     aucune fiche. On réutilise le portail — pas de second écran à dessiner —
     en changeant la case du code en case du nom. Rien n'est inscrit avant
     qu'elle réponde. */
  function pideNombre(sugerido) {
    var caja = document.querySelector("#site-gate-overlay > div");
    var zona = document.getElementById("auth-google-boton");
    if (zona && zona.parentNode) zona.parentNode.style.display = "none";
    var intro = caja && caja.querySelector("p:nth-of-type(2)");
    if (intro) intro.textContent = T.bienvenida;

    var pin = document.getElementById("site-gate-pin");
    if (pin) pin.style.display = "none";

    var campo = document.getElementById("site-gate-code");
    if (campo) {
      campo.placeholder = T.tuNombre;
      campo.maxLength = 120;
      campo.style.textTransform = "none";       // le code était en majuscules
      campo.style.letterSpacing = "normal";
      campo.value = sugerido || "";
      campo.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); enviaNombre(); }
      });
    }

    var btn = document.getElementById("site-gate-btn");
    if (btn) {
      btn.textContent = T.entrar;
      var nuevo = btn.cloneNode(true);               // on détache le gestionnaire du portail
      btn.parentNode.replaceChild(nuevo, btn);
      nuevo.addEventListener("click", enviaNombre);
    }
    if (campo) { campo.focus(); campo.select(); }
  }

  function enviaNombre() {
    var campo = document.getElementById("site-gate-code");
    var nombre = ((campo && campo.value) || "").trim();
    if (nombre.length < 2) { aviso(T.faltaNombre); if (campo) campo.focus(); return; }
    pide("auth_registrar", { credential: credencialEnMano, nombre: nombre }).then(recibe);
  }

  function llegaCredencial(resp) {
    credencialEnMano = resp && resp.credential;
    if (!credencialEnMano) return;
    pide("auth_google", { credential: credencialEnMano }).then(recibe);
  }

  function recibe(r) {
    var d = r && r.data;
    if (d && d.estado === "vincular") {
      /* Si la porte est ouverte, personne ne devrait voir cet écran. Quand ça
         arrive quand même, le serveur dit laquelle des conditions a manqué :
         on le pose dans la console plutôt que sous les yeux de l'élève. */
      if (d.porque) { try { console.log("auth: vincular —", d.porque); } catch (e) {} }
      return pideVincular(d.nombre);
    }
    if (d && d.estado === "nueva") return pideNombre(d.nombre);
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
        : c === "falta_nombre" ? T.faltaNombre
        : c === "registro_cerrado" ? T.cerrado
        : c === "correo_sin_verificar" ? T.cerrado
        : c === "sin_red" ? T.sinRed
        : T.sinRed);
  }

  /* ---------- au chargement ---------- */

  // 1. la visite en cours a déjà son élève : on ouvre sans réseau, sans clignoter
  var guardada = leeSesion(LLAVE_FICHA);
  if (guardada) {
    try { abre(JSON.parse(guardada)); } catch (e) { quitaSesion(LLAVE_FICHA); }
  }

  // 1b. la page n'a pas de portail du tout : on en pose un, identique
  if (!abierto) construyePuerta();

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

  /* ---------- « J'ai fini cette leçon » ----------
   *
   * Les exercices se cochent tout seuls quand l'élève clique « Vérifier ».
   * Mais une leçon n'est pas la somme de ses exercices : il faut pouvoir dire
   * « c'est lu, c'est travaillé, je passe à la suite ». C'est ce bouton.
   *
   * Il s'écrit exactement là où s'écrivent les exercices, sous la clé
   * « __completa ». Le serveur et les pages de suivi écartent les clés qui
   * commencent par deux tirets bas : ce ne sont pas des exercices et elles ne
   * doivent pas gonfler les comptes. Rien à ajouter dans la base.
   *
   * Il se décoche : un clic de travers se répare.
   */

  var MARCA = "__completa";

  function viaActual() {
    var v = location.pathname;
    try { v = decodeURIComponent(v); } catch (e) {}
    return v;
  }

  /* Une leçon est un fichier rangé dans un dossier d'un niveau. Les index qui
     vivent à la racine du niveau — grammaire.html, quiz.html — n'en sont pas. */
  function esLeccion() {
    /* L'expression vit ici, et non dans une variable du module : cette
       fonction est appelée depuis le haut du fichier, où un « var » déclaré
       plus bas est encore vide — il n'y a que les fonctions qui remontent. */
    var t = viaActual().replace(/^\/+/, "").split("/");
    return t.length >= 3 && /^(A1|A2|B1|B2)(\.\d+)?$/.test(t[0]);
  }

  /* Le code sert de clé au suivi local. Il vient de notre session quand elle
     est ouverte, sinon du portail de la page, pour l'élève qui entre encore
     avec son code pendant la transition. */
  function codigoActual() {
    if (window.__ALUMNA && window.__ALUMNA.codigo) return window.__ALUMNA.codigo;
    var v = leeSesion(LLAVE_PORTON);
    return v ? String(v).split("|")[0] : null;
  }

  function cuantosEjercicios() { return document.querySelectorAll("[data-check]").length; }

  function marcada(codigo) {
    var f = cargaProg(codigo)[viaActual()];
    return Boolean(f && f.reviewed && f.reviewed[MARCA]);
  }

  function marca(codigo, puesta) {
    var via = viaActual(), d = cargaProg(codigo), f = d[via];
    if (!f) {
      f = d[via] = { title: document.title, total: cuantosEjercicios(), reviewed: {}, wrong: {} };
    }
    if (!f.reviewed) f.reviewed = {};
    if (!f.wrong) f.wrong = {};
    if (puesta) { f.reviewed[MARCA] = true; f.wrong[MARCA] = []; }
    else { delete f.reviewed[MARCA]; delete f.wrong[MARCA]; }
    ponLocal(llaveProg(codigo), JSON.stringify(d));
  }

  var T_FIN = { hacer: "J'ai fini cette leçon", hecho: "Leçon terminée" };

  function traduceBoton() {
    if (!window.I18N || !window.I18N.add) return;
    window.I18N.add({
      "J'ai fini cette leçon": {
        es: "He terminado esta lección", en: "I've finished this lesson",
        fr: "J'ai fini cette leçon", de: "Ich habe diese Lektion beendet",
        ko: "이 과를 끝냈어요", zh: "我已学完这一课"
      },
      "Leçon terminée": {
        es: "Lección terminada", en: "Lesson completed", fr: "Leçon terminée",
        de: "Lektion abgeschlossen", ko: "완료한 과", zh: "本课已完成"
      }
    });
  }

  function montaCompletar() {
    if (!esLeccion()) return false;
    if (document.getElementById("auth-completar")) return true;
    var codigo = codigoActual();
    if (!codigo || !document.body) return false;

    var caja = document.createElement("div");
    caja.id = "auth-completar";
    caja.style.cssText = "margin:3.2rem auto 2.6rem;padding:0 1rem;max-width:46rem;text-align:center";

    var b = document.createElement("button");
    b.type = "button";
    b.style.cssText = "font:600 1.05rem/1.3 inherit;padding:.85rem 1.7rem;border-radius:999px;" +
      "cursor:pointer;border:1.5px solid currentColor;background:transparent;color:inherit;" +
      "display:inline-flex;align-items:center;gap:.55rem;opacity:.75";
    b.addEventListener("mouseenter", function () { b.style.opacity = "1"; });
    b.addEventListener("mouseleave", function () { pinta(); });

    /* La coche vit dans son propre élément : le traducteur remplace des textes
       entiers, et « ✓ Leçon terminée » ne correspondrait à aucune entrée. */
    var coche = document.createElement("span");
    coche.setAttribute("aria-hidden", "true");
    var texto = document.createElement("span");
    b.appendChild(coche); b.appendChild(texto);

    function pinta() {
      var ok = marcada(codigo);
      coche.textContent = ok ? "✓" : "";
      coche.style.display = ok ? "" : "none";
      texto.textContent = ok ? T_FIN.hecho : T_FIN.hacer;
      b.style.opacity = ok ? "1" : ".75";
      b.style.borderStyle = ok ? "solid" : "dashed";
      b.setAttribute("aria-pressed", ok ? "true" : "false");
    }

    b.addEventListener("click", function () {
      var ahora = !marcada(codigo);
      marca(codigo, ahora);
      pinta();
      encola({ via: viaActual(), titulo: document.title, total: cuantosEjercicios(),
               ejercicio: MARCA, fallos: [], hecho: ahora });
    });

    pinta();
    caja.appendChild(b);
    document.body.appendChild(caja);
    traduceBoton();
    return true;
  }

  /* Le portail de la page s'ouvre sans recharger : si l'élève entre son code
     après le chargement, on attend que la porte s'ouvre pour poser le bouton. */
  function vigilaCompletar() {
    if (!esLeccion() || montaCompletar()) return;
    var d = document.documentElement;
    if (!window.MutationObserver) return;
    var ojo = new MutationObserver(function () {
      if (d.classList.contains("site-gate-unlocked") && montaCompletar()) ojo.disconnect();
    });
    ojo.observe(d, { attributes: true, attributeFilter: ["class"] });
    setTimeout(function () { ojo.disconnect(); }, 600000);
  }

  cuandoListo(vigilaCompletar);

  /* ---------- la porte, pour les pages qui n'en avaient pas ----------
   *
   * Seize annexes de grammaire sont parties sans portail : le lien suffisait
   * à les ouvrir. On construit ici le même portail que portent les autres
   * pages, avec les mêmes identifiants, pour que tout le reste du fichier —
   * le bouton Google, le lien du compte, les messages d'erreur — y travaille
   * sans savoir qu'il n'était pas là.
   *
   * Une différence qui compte : le code n'est plus vérifié contre une liste
   * écrite dans la page, mais par la base. Rien à lire dans le source.
   */
  function construyePuerta() {
    if (document.getElementById("site-gate-overlay")) return;
    if (!esLeccion() || !document.body) return;
    var raiz = document.documentElement;
    if (raiz.classList.contains("site-gate-unlocked")) return;

    if (!document.getElementById("site-gate-style")) {
      var st = document.createElement("style");
      st.id = "site-gate-style";
      st.textContent = "html:not(.site-gate-unlocked) body > *:not(#site-gate-overlay)" +
                       "{display:none!important}";
      (document.head || raiz).appendChild(st);
    }

    var ov = document.createElement("div");
    ov.id = "site-gate-overlay";
    ov.style.cssText = "position:fixed;inset:0;z-index:999999;background:#171933;display:flex;" +
      "align-items:flex-start;justify-content:center;font-family:-apple-system," +
      "BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;overflow-y:auto;padding:3.5vh 0;";
    ov.innerHTML =
      '<div style="width:100%;max-width:480px;padding:0 1.4rem;text-align:center;">' +
      '<div style="height:8px;border-radius:8px;background:linear-gradient(90deg,#378EF6 33%,' +
        '#ffffff 33%,#ffffff 66%,#393B66 66%);margin-bottom:2rem;"></div>' +
      '<img src="/assets/persona/sourire_s.png" alt="Karla" style="width:168px;height:auto;' +
        'margin:0 0 1.2rem;display:inline-block;' +
        'filter:drop-shadow(0 16px 32px rgba(10,11,26,.6));">' +
      '<h1 style="margin:0 0 .7rem;font-size:2.6rem;line-height:1.15;letter-spacing:-.01em;' +
        'color:#F4F6FF;">&#127467;&#127479; Welcome to your French learning journey</h1>' +
      '<p style="margin:0 0 1rem;color:#7DB6FA;font-size:1.15rem;font-weight:800;' +
        'letter-spacing:.04em;text-transform:uppercase;">Accès réservé</p>' +
      '<p style="margin:0 0 2.2rem;color:#B8B8B8;font-size:1.3rem;line-height:1.4;">' +
        'Entre avec ton compte Google.</p>' +
      '<input id="site-gate-code" type="text" placeholder="Code (ex. A1B2C3)" autocomplete="off" ' +
        'spellcheck="false" maxlength="6" style="width:100%;box-sizing:border-box;' +
        'padding:1.1rem 1.2rem;margin-bottom:.9rem;border-radius:12px;border:1px solid #3F4278;' +
        'background:#2A2C50;color:#F4F6FF;font-size:1.4rem;text-transform:uppercase;">' +
      '<input id="site-gate-pin" type="text" inputmode="numeric" placeholder="PIN (4 chiffres)" ' +
        'autocomplete="off" maxlength="4" style="width:100%;box-sizing:border-box;' +
        'padding:1.1rem 1.2rem;margin-bottom:1.3rem;border-radius:12px;border:1px solid #3F4278;' +
        'background:#2A2C50;color:#F4F6FF;font-size:1.4rem;">' +
      '<button id="site-gate-btn" type="button" style="width:100%;padding:1.15rem;border:none;' +
        'border-radius:999px;background:#378EF6;color:#fff;font-weight:800;font-size:1.3rem;' +
        'cursor:pointer;">Entrer</button>' +
      '<p id="site-gate-err" style="display:none;margin:1rem 0 0;color:#ff8a94;font-size:1.05rem;' +
        'text-align:center;">Code ou PIN incorrect.</p>' +
      '</div>';
    document.body.appendChild(ov);
    raiz.style.overflow = "hidden";

    function entra() {
      var c = (document.getElementById("site-gate-code") || {}).value || "";
      var p = (document.getElementById("site-gate-pin") || {}).value || "";
      if (!c || !p) return;
      pide("auth_codigo", { codigo: c, pin: p }).then(recibe);
    }
    document.getElementById("site-gate-btn").addEventListener("click", entra);
    document.getElementById("site-gate-pin").addEventListener("keydown", function (e) {
      if (e.key === "Enter") entra();
    });
    document.getElementById("site-gate-code").addEventListener("keydown", function (e) {
      if (e.key === "Enter") document.getElementById("site-gate-pin").focus();
    });
  }
})();
