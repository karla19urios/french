/* El personaje: Karla, recortada y viva.

   Tres capas superpuestas que siempre están alineadas, porque las fotos se tomaron con
   el mismo encuadre al píxel: el cuerpo entero, los ojos y la boca. Cambiar sólo los ojos
   deja parpadear sin tocar la boca, y cambiar sólo la boca deja hablar sin congelar la cara.

   Respira y se balancea siempre. Parpadea sola. Mueve los labios con el nivel real del
   audio que esté sonando. Las reacciones (pensar, reír, saludar, bravo) cambian el cuerpo
   entero y por eso tapan los ojos y la boca mientras duran.

   Los archivos van en dos resoluciones: las "_s" para el personaje pequeño, que son las
   únicas que se cargan al entrar, y las grandes sólo cuando el estudiante lo agranda.

   Encima de todo esto va el relevo: mount() monta la foto ya y se trae por detrás el
   modelo de tres dimensiones (persona3d.js). Cuando llega, releva a la foto en el mismo
   hueco. Si no puede — sin WebGL, con ahorro de datos, con menos movimiento pedido, o si
   el archivo falla — la foto se queda y nadie se entera.

   window.Persona.mount(caja, opts) -> { el, state(nombre, ms), attach(audio), lire(alineacion),
                                         parler(bool), big(bool), destroy() }
   opts.plano = true fuerza la foto y no intenta el modelo.
*/
(function () {
  "use strict";
  var me = document.currentScript;
  var MOI = me && me.src ? me.src : location.href;
  var RACINE = MOI.replace(/[?#].*$/, "").replace(/[^\/]*$/, "");
  var BASE = RACINE + "persona/";
  // El ?v=N con el que la página pide este archivo se arrastra al motor 3D y al modelo:
  // una sola subida de versión renueva los tres, y nadie se queda con la mitad vieja.
  var VERSION = (MOI.match(/\?[^#]*/) || [""])[0];
  var EN_3D = RACINE + "persona3d.js" + VERSION;
  var MODELE = BASE + "modele.glb" + VERSION;

  var W = 402, H = 528;                       // el recorte del cuerpo, en píxeles del original
  // las cajas de boca y ojos, en fracción del cuerpo: medidas diferenciando los fotogramas
  var MOUTH = { l: 142 / W, t: 123 / H, w: 170 / W, h: 107 / H };
  var EYES  = { l: 127 / W, t:  56 / H, w: 200 / W, h: 104 / H };
  var BOUCHES = ["m_repos", "m_mmm", "m_ou", "m_sourire", "m_ah"];   // de cerrada a abierta

  // ---------- de las letras a la boca ----------
  // El volumen no sabe pronunciar: la m de "comme" suena fuerte y pide boca abierta,
  // cuando los labios tienen que estar pegados. Las marcas de tiempo de la voz dicen
  // qué letra suena en cada instante, y de ahí sale la forma.
  var VOYELLES = { "a": 4, "\u00e2": 4, "\u00e0": 4,
                   "o": 2, "\u00f4": 2, "u": 2, "\u00fb": 2, "\u00f9": 2, "\u0153": 2,
                   "e": 3, "\u00e9": 3, "\u00e8": 3, "\u00ea": 3, "\u00eb": 3,
                   "i": 3, "\u00ee": 3, "\u00ef": 3, "y": 3 };
  // m_mmm enseña los dientes: no sirve para una m. La boca cerrada es m_repos.
  var BILABIALES = "mbp";          // los labios se tocan: entre ellos no se ve nada
  var LABIODENTALES = "fv";        // los dientes de arriba sobre el labio de abajo
  var MUDAS = " \t\n\r.,;:!?\u2026\u00ab\u00bb\"'()[]-\u2013\u2014/";
  var SILENCIO_MIN = 0.11;         // una pausa más corta que esto no cierra la boca

  // Devuelve [{t0, t1, m}] a partir de la alineación que manda la voz.
  function visemes(car, ini, fin) {
    var n = Math.min(car.length, ini.length, fin.length), v = new Array(n), i, c;
    for (i = 0; i < n; i++) {
      c = String(car[i]).toLowerCase();
      if (MUDAS.indexOf(c) >= 0) { v[i] = -1; continue; }                  // silencio
      if (BILABIALES.indexOf(c) >= 0) { v[i] = 0; continue; }              // m, b, p: cerrada
      if (LABIODENTALES.indexOf(c) >= 0) { v[i] = 1; continue; }           // f, v
      if (VOYELLES[c] != null) {
        // "ou" y "eu" son una sola vocal redonda, no dos
        var sig = (car[i + 1] || "").toLowerCase();
        v[i] = ((c === "o" || c === "e") && sig === "u") ? 2 : VOYELLES[c];
        continue;
      }
      v[i] = -2;                                                           // consonante
    }
    // Una consonante ya va colocando la boca de la vocal que viene detrás — es lo que
    // hace que una cara hablando no parezca una marioneta. Un punto menos de apertura.
    for (i = 0; i < n; i++) {
      if (v[i] !== -2) continue;
      var j = i + 1, prox = 3;
      while (j < n && j <= i + 3) { if (v[j] >= 0) { prox = v[j]; break; } j++; }
      v[i] = Math.max(1, prox - 1);
    }
    for (i = 0; i < n; i++) {
      if (v[i] !== -1) continue;
      v[i] = (fin[i] - ini[i] >= SILENCIO_MIN) ? 0 : (i ? v[i - 1] : 0);   // pausa corta: sigue
    }
    var out = [];
    for (i = 0; i < n; i++) {
      if (out.length && out[out.length - 1].m === v[i]) out[out.length - 1].t1 = fin[i];
      else out.push({ t0: ini[i], t1: fin[i], m: v[i] });
    }
    return out;
  }
  // en reposo sonríe: es la cara con la que la ve el estudiante casi todo el tiempo
  var CORPS = { repos: "sourire", neutre: "neutre", pense: "reflexion", rire: "rire",
                surprise: "surprise", salut: "salut", bravo: "bravo",
                ecoute: "ecoute", doute: "doute" };
  var MASQUE_BOUCHE = "radial-gradient(ellipse 58% 54% at 50% 52%, #000 52%, rgba(0,0,0,.6) 78%, transparent 100%)";
  var MASQUE_YEUX = "radial-gradient(ellipse 64% 50% at 50% 50%, #000 48%, rgba(0,0,0,.6) 76%, transparent 100%)";

  var css = false;
  function style() {
    if (css) return; css = true;
    var s = document.createElement("style");
    s.id = "persona-css";
    s.textContent =
      ".pna{position:relative;display:block;pointer-events:none;" +
        "aspect-ratio:" + W + "/" + H + ";transform-origin:50% 92%;will-change:transform}" +
      ".pna img{position:absolute;display:block;image-rendering:auto}" +
      ".pna .pna-c{inset:0;width:100%;height:100%;opacity:0;transition:opacity .16s ease;z-index:1}" +
      ".pna .pna-c.on{opacity:1}" +
      ".pna .pna-m," + ".pna .pna-y{opacity:0;transition:opacity .09s linear}" +
      ".pna .pna-m.on,.pna .pna-y.on{opacity:1}" +
      // El recorte se queda quieto sobre la cara y la boca se mueve DENTRO de él: así
      // la quijada puede bajar entre una foto y la siguiente sin despegar el borde.
      ".pna .pna-mw{position:absolute;z-index:2;left:" + (MOUTH.l * 100) + "%;top:" + (MOUTH.t * 100) + "%;" +
        "width:" + (MOUTH.w * 100) + "%;height:" + (MOUTH.h * 100) + "%;" +
        "-webkit-mask-image:" + MASQUE_BOUCHE + ";mask-image:" + MASQUE_BOUCHE + "}" +
      ".pna .pna-mi{position:absolute;inset:0;transform-origin:50% 14%;will-change:transform}" +
      ".pna .pna-m{inset:0;width:100%;height:100%}" +
      ".pna .pna-y{z-index:3;left:" + (EYES.l * 100) + "%;top:" + (EYES.t * 100) + "%;" +
        "width:" + (EYES.w * 100) + "%;height:" + (EYES.h * 100) + "%;" +
        "-webkit-mask-image:" + MASQUE_YEUX + ";mask-image:" + MASQUE_YEUX + "}" +
      // El envoltorio guarda el hueco: dentro vive primero la foto y luego el modelo, los
      // dos a tamaño completo y en el mismo sitio, para que el relevo no mueva ni un
      // píxel de la página alrededor.
      ".pna-env{position:relative;display:block;pointer-events:none;" +
        "aspect-ratio:" + W + "/" + H + "}" +
      ".pna-env>.pna,.pna-env>.pna3{position:absolute;inset:0;width:100%;height:100%}" +
      "@media (prefers-reduced-motion:reduce){.pna{transform:none!important}}";
    document.head.appendChild(s);
  }

  // ---------- nivel del audio que esté sonando ----------
  var ctx = null, taps = new WeakMap();
  function analyser(audio) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !audio) return null;
    if (taps.has(audio)) return taps.get(audio);
    try {
      ctx = ctx || new AC();
      if (ctx.state === "suspended") ctx.resume();
      // Enchufar un <audio> a un contexto parado lo deja mudo, y el navegador no deja
      // arrancar el contexto hasta que el estudiante toca algo. Mejor sin análisis y con
      // la boca fingida un momento que una lección que se queda sin voz.
      if (ctx.state !== "running") return null;
      var src = ctx.createMediaElementSource(audio);
      var an = ctx.createAnalyser();
      an.fftSize = 512; an.smoothingTimeConstant = .2;
      src.connect(an); an.connect(ctx.destination);
      var buf = new Uint8Array(an.fftSize);
      var tap = { an: an, buf: buf };
      taps.set(audio, tap);
      return tap;
    } catch (e) { return null; }
  }
  function level(audio) {
    var t = analyser(audio);
    if (!t) return -1;                        // sin análisis posible: el llamador finge
    t.an.getByteTimeDomainData(t.buf);
    var s = 0;
    for (var i = 0; i < t.buf.length; i += 2) { var v = (t.buf[i] - 128) / 128; s += v * v; }
    return Math.sqrt(s / (t.buf.length / 2));
  }

  function mount(caja, opts) {
    style();
    opts = opts || {};
    var box = document.createElement("div");
    box.className = "pna" + (opts.className ? " " + opts.className : "");
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", opts.alt || "");

    var grand = false, chargees = {}, epoca = 0;
    function src(nom) { return BASE + nom + (grand ? "" : "_s") + ".png"; }

    function img(cls, nom, pere) {
      var i = new Image();
      i.className = cls; i.alt = ""; i.decoding = "async";
      if (nom) i.src = src(nom);
      (pere || box).appendChild(i);
      return i;
    }

    var mw = document.createElement("div"); mw.className = "pna-mw";
    var mi = document.createElement("div"); mi.className = "pna-mi";
    mw.appendChild(mi); box.appendChild(mw);

    // cuerpo: el de reposo siempre cargado, los demás la primera vez que hacen falta
    var corps = {}, corpsActif = null;
    function corpsImg(cle) {
      if (corps[cle]) return corps[cle];
      var i = img("pna-c", CORPS[cle]);
      corps[cle] = i;
      return i;
    }
    function montreCorps(cle) {
      var i = corpsImg(cle);
      if (corpsActif === i) return;
      var antes = corpsActif;
      corpsActif = i;
      // La cara vieja no se apaga hasta que la nueva está descargada: la primera vez que
      // sale un gesto su archivo aún no ha llegado, y si se cambiara ya mismo ella se
      // quedaría en blanco ese rato. El cuadro de espera es para que el fundido arranque.
      // Si entretanto cambió el gesto otra vez, este ya no toca: dos gestos en el mismo
      // cuadro dejaban las dos caras encendidas y una se quedaba pegada para siempre.
      var muestra = function () {
        requestAnimationFrame(function () {
          if (corpsActif !== i) return;
          if (antes) antes.classList.remove("on");
          i.classList.add("on");
        });
      };
      if (i.complete && i.naturalWidth) muestra();
      else {
        i.addEventListener("load", muestra, { once: true });
        i.addEventListener("error", muestra, { once: true });
      }
    }
    corpsImg("repos").classList.add("on");
    corpsActif = corps.repos;

    // ojos y boca: se montan cuando se usan
    var yeux = {}, bouches = {}, yeuxActif = null, boucheActive = null;
    function yeuxImg(nom) { return yeux[nom] || (yeux[nom] = img("pna-y", nom)); }
    function boucheImg(nom) { return bouches[nom] || (bouches[nom] = img("pna-m", nom, mi)); }
    function montreYeux(nom) {
      if (yeuxActif && yeuxActif !== (nom && yeux[nom])) yeuxActif.classList.remove("on");
      yeuxActif = nom ? yeuxImg(nom) : null;
      if (yeuxActif) yeuxActif.classList.add("on");
    }
    function montreBouche(n) {
      var nom = n < 0 ? null : BOUCHES[n];
      if (boucheActive && boucheActive !== (nom && bouches[nom])) boucheActive.classList.remove("on");
      boucheActive = nom ? boucheImg(nom) : null;
      if (boucheActive) boucheActive.classList.add("on");
    }
    // La apertura es un número con decimales; la foto es la más cercana y la diferencia
    // la pone la quijada estirándose. Cinco fotos dan un movimiento seguido, no cinco saltos.
    var pose = "";
    function poseBouche(v) {
      var i = Math.round(v), f = v - i;
      montreBouche(i);
      var p = "translateY(" + (f * 3.2).toFixed(2) + "%) scaleY(" + (1 + f * .18).toFixed(3) + ")";
      if (p !== pose) { pose = p; mi.style.transform = p; }
    }
    function precharge() {                     // bocas: al primer intento de hablar
      if (chargees.bouches) return;
      chargees.bouches = 1;
      BOUCHES.forEach(boucheImg);
    }

    // ---------- bucle ----------
    var audio = null, geste = null, minuteur = 0, raf = 0, faux = false;
    var lettres = null, lettreI = 0, segPrev = -1;   // visemas en curso, y por dónde va
    var hocheJusqua = 0, HOCHE_MS = 420;    // el asentimiento de cabeza al empezar una frase
    var pasoT = 0, TAU_MS = 70;             // lo que tarda la quijada en llegar (95%)
    var lisse = 0, pic = 0, courant = -1, alterne = 0, faux0 = 0;
    var prochainClin = performance.now() + 1200 + Math.random() * 3000, clinJusqua = 0, clinPhase = 0;

    function choisir(n) {
      var r = pic > .012 ? n / pic : 0;
      if (r >= .78) return 4;                  // ah
      if (r >= .46) return (alterne++ % 3 === 2) ? 2 : 3;   // sourire, y un « ou » de vez en cuando
      if (r >= .17) return 1;                  // mmm
      return 0;                                // boca cerrada
    }

    function boucle(t) {
      raf = requestAnimationFrame(boucle);
      // lo que le hayan dado por attach() manda; si no, lo que esté diciendo la página
      // (assets/tts.js publica su <audio> ahí), para que mueva los labios en cualquier parte
      var son = (audio && !audio.paused && !audio.ended) ? audio : null;
      if (!son && window.__ttsAudio) {
        try { var x = window.__ttsAudio(); if (x && !x.paused && !x.ended) son = x; } catch (e) {}
      }
      // parler(true): la voz del aparato (speechSynthesis) no da un <audio> que analizar,
      // así que mueve la boca al ritmo fingido de abajo, igual que cuando no hay AudioContext.
      var parle = !!son || faux;

      // --- respiración y balanceo: siempre, aunque esté callada ---
      var resp = Math.sin(t / 2000) * .9 + Math.sin(t / 3100) * .4;      // %
      var bal = Math.sin(t / 3600) * .45 + Math.sin(t / 5300) * .25;     // grados
      var souffle = 1 + Math.sin(t / 2000) * .004;
      // El cabeceo va con lo abierta que está la boca, no con el volumen: cuando la voz
      // manda las letras no hay volumen que medir, y la cabeza se quedaba quieta justo
      // mientras hablaba con su propia voz.
      var saut = parle ? Math.sin(t / 150) * .22 * Math.min(1, Math.max(0, courant) / 2.2) : 0;
      var hoche = 0;
      if (hocheJusqua > t) hoche = Math.sin((1 - (hocheJusqua - t) / HOCHE_MS) * Math.PI) * 1.6;
      box.style.transform = "translateY(" + (resp + saut + hoche).toFixed(2) + "%) " +
                            "rotate(" + (bal + hoche * .25).toFixed(2) + "deg) " +
                            "scale(" + souffle.toFixed(4) + ")";

      // --- parpadeo: sólo cuando no hay un gesto de cuerpo entero puesto ---
      if (!geste) {
        if (!clinJusqua && t > prochainClin) {
          clinJusqua = t + 150; clinPhase = 0;
          prochainClin = t + 2600 + Math.random() * 4200;
          if (Math.random() < .18) prochainClin = t + 420;     // de vez en cuando, doble
        }
        if (clinJusqua) {
          var k = (clinJusqua - t) / 150;
          var veut = k > .78 || k < .2 ? "y_bas" : "y_fermes";
          if (veut !== clinPhase) { montreYeux(veut); clinPhase = veut; }
          if (t > clinJusqua) { clinJusqua = 0; clinPhase = 0; montreYeux(null); }
        }
      }

      // --- boca ---
      if (geste) { poseBouche(-1); pasoT = t; return; }
      if (!parle) {
        if (courant !== -1) { courant = -1; poseBouche(-1); }
        lisse = pic = 0; segPrev = -1; pasoT = t;
        return;
      }
      precharge();

      // Si la voz mandó las letras, mandan ellas: la boca dice lo que se está diciendo.
      var quiere;
      if (lettres && son) {
        var ahora = son.currentTime;
        while (lettreI > 0 && lettres[lettreI].t0 > ahora) lettreI--;
        while (lettreI < lettres.length - 1 && lettres[lettreI].t1 <= ahora) lettreI++;
        quiere = lettres[lettreI].m;
        // Al arrancar una frase después de un silencio la cabeza asiente, y casi la mitad
        // de las veces parpadea: de lejos eso da más vida que cualquier forma de boca.
        if (lettreI !== segPrev) {
          if (segPrev >= 0 && lettres[segPrev].m === 0 &&
              lettres[segPrev].t1 - lettres[segPrev].t0 >= SILENCIO_MIN) {
            hocheJusqua = t + HOCHE_MS;
            if (!clinJusqua && Math.random() < .45) prochainClin = t + 80;
          }
          segPrev = lettreI;
        }
      } else {
        var n = son ? level(son) : -1;
        if (n < 0) {                           // sin AudioContext: dos ritmos que no cuadran
          n = Math.max(0, Math.sin(t / 118) * .5 + Math.sin(t / 193) * .5) * .09;
          pic = .09;
        } else {
          pic = Math.max(n, pic * .985);
        }
        lisse = n > lisse ? n * .65 + lisse * .35 : n * .22 + lisse * .78;
        quiere = choisir(lisse);
      }
      // La quijada no va a velocidad fija: arranca rápido y frena al llegar, como una de
      // verdad. Y si la letra siguiente llega antes de que termine, se queda a medio camino
      // — eso que parece un defecto es justo lo que hace una boca hablando deprisa.
      // Medido en tiempo y no en cuadros: el navegador los frena en una pestaña de fondo
      // o en un teléfono lento, y entonces la boca se quedaba arrastrándose detrás.
      var dt = Math.min(400, t - pasoT);
      pasoT = t;
      if (courant < 0) courant = quiere;
      else {
        courant += (quiere - courant) * (1 - Math.pow(.05, dt / TAU_MS));
        if (Math.abs(quiere - courant) < .02) courant = quiere;
      }
      poseBouche(courant);
    }

    function state(nom, ms) {
      clearTimeout(minuteur);
      if (!nom || !CORPS[nom] || nom === "repos") {
        geste = null;
        montreCorps("repos");
        return inst;
      }
      geste = nom;
      montreYeux(null); poseBouche(-1);
      montreCorps(nom);
      if (ms) minuteur = setTimeout(function () { if (geste === nom) state(null); }, ms);
      return inst;
    }

    var inst = {
      el: box,
      state: state,
      attach: function (a) {
        audio = a || null;
        if (!a) { lettres = null; lettreI = 0; }
        else precharge();
        return inst;
      },
      // habla sin un <audio> que analizar: la voz del aparato, que no se puede medir
      parler: function (on) { faux = !!on; if (faux) precharge(); return inst; },
      // la alineación que manda la voz: {characters, character_start_times_seconds, …}
      lire: function (al) {
        lettres = null; lettreI = 0; segPrev = -1;
        try {
          if (al && al.characters && al.characters.length) {
            lettres = visemes(al.characters, al.character_start_times_seconds,
                              al.character_end_times_seconds);
            precharge();
          }
        } catch (e) { lettres = null; }
        return inst;
      },
      // cambia a los archivos de resolución completa (sólo cuando el personaje se agranda)
      big: function (on) {
        on = !!on;
        if (on === grand) return inst;
        grand = on;
        // El archivo grande tarda en bajar y un <img> no pinta nada mientras llega:
        // si se cambiara el src de golpe, ella desaparecería un momento al agrandarla.
        // Se queda la pequeña estirada hasta que la grande está lista, y entonces cambia.
        var mia = ++epoca;
        var cambia = function (el, nom) {
          var url = src(nom);
          if (el.getAttribute("src") === url) return;
          var pre = new Image();
          var pon = function () { if (mia === epoca) el.src = url; };
          pre.onload = pon; pre.onerror = pon; pre.src = url;
        };
        Object.keys(corps).forEach(function (k) { cambia(corps[k], CORPS[k]); });
        Object.keys(yeux).forEach(function (k) { cambia(yeux[k], k); });
        Object.keys(bouches).forEach(function (k) { cambia(bouches[k], k); });
        return inst;
      },
      destroy: function () { cancelAnimationFrame(raf); clearTimeout(minuteur); box.remove(); }
    };

    (caja || document.body).appendChild(box);
    raf = requestAnimationFrame(boucle);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf) raf = requestAnimationFrame(boucle);
    });
    return inst;
  }

  // ---------- el relevo al modelo de tres dimensiones ----------
  // La foto aparece en el mismo cuadro, porque pesa kilobytes y ya está en caché. El
  // modelo pesa megas: se trae por detrás, sin bloquear nada, y cuando llega releva a la
  // foto en su sitio exacto. Si no hay WebGL, si el teléfono va en ahorro de datos, si
  // la alumna ha pedido menos movimiento o si el archivo no llega, no pasa nada: se
  // queda la foto, que es un personaje completo por sí sola y no un sustituto pobre.
  var guion = null;
  function carga3d() {
    if (window.Persona3D) return Promise.resolve();
    if (guion) return guion;
    guion = new Promise(function (ok, mal) {
      var sc = document.createElement("script");
      sc.src = EN_3D;
      sc.async = true;
      sc.onload = function () { window.Persona3D ? ok() : mal(new Error("persona3d sin Persona3D")); };
      sc.onerror = function () { mal(new Error("no se pudo cargar persona3d.js")); };
      document.head.appendChild(sc);
    });
    return guion;
  }
  function quiere3d(opts) {
    if (opts.plano) return false;                              // la página pide foto y basta
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    } catch (e) {}
    return true;
  }

  // Lo que ve quien llama: un objeto que no cambia aunque por debajo cambie el motor.
  // Si devolviéramos el de la foto, al relevar se quedaría hablándole a un muñeco muerto.
  function monta(caja, opts) {
    opts = opts || {};
    style();
    var env = document.createElement("div");
    env.className = "pna-env";
    (caja || document.body).appendChild(env);

    var plano = mount(env, opts), activo = plano;
    // Lo último que se le pidió, para repetírselo al modelo cuando tome el relevo: si no,
    // un relevo a media frase la dejaría muda hasta la siguiente.
    var ult = { estado: null, ms: 0, audio: null, al: null, parler: false, big: false };

    var proxy = {
      el: env,
      state: function (n, ms) { ult.estado = n; ult.ms = ms; activo.state(n, ms); return proxy; },
      attach: function (a) { ult.audio = a || null; if (!a) ult.al = null; activo.attach(a); return proxy; },
      parler: function (on) { ult.parler = !!on; activo.parler(on); return proxy; },
      lire: function (al) { ult.al = al; activo.lire(al); return proxy; },
      big: function (on) { ult.big = !!on; activo.big(on); return proxy; },
      destroy: function () { try { activo.destroy(); } catch (e) {} env.remove(); }
    };

    if (quiere3d(opts)) {
      carga3d().then(function () {
        return window.Persona3D.mount(env, { modelo: MODELE, alt: opts.alt, big: ult.big });
      }).then(function (tri) {
        // Si entretanto la página la ha quitado de en medio, el modelo se tira: montarlo
        // en un hueco que ya no existe deja una tarjeta gráfica trabajando para nadie.
        if (!env.parentNode) { try { tri.destroy(); } catch (e) {} return; }
        tri.el.style.position = "absolute";
        tri.el.style.inset = "0";
        activo = tri;
        if (ult.audio) tri.attach(ult.audio);
        if (ult.al) tri.lire(ult.al);
        if (ult.parler) tri.parler(true);
        if (ult.estado) tri.state(ult.estado, ult.ms);
        try { plano.destroy(); } catch (e) {}
      })["catch"](function () { /* la foto se queda, y no se le dice nada a nadie */ });
    }
    return proxy;
  }

  window.Persona = { mount: monta, plano: mount, base: BASE, ratio: W + " / " + H };
})();
