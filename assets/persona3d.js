/* El personaje en tres dimensiones: la misma Karla, pero con cara que se mueve entera.

   Por qué existe esto habiendo ya assets/persona.js: aquel recorta cinco fotos de boca y
   las cambia. Por bien que se interpole, el resto de la cara está congelada — y lo que hace
   que una cara hablando parezca viva no es la boca, es que la mandíbula gira, las mejillas
   se hunden, las cejas se mueven y la cabeza no está quieta nunca.

   Un modelo con blendshapes de ARKit tiene 52 mandos para todo eso. La voz ya nos dice qué
   letra suena en cada instante (las marcas de tiempo de ElevenLabs); aquí se traducen a
   posiciones de cara en vez de a un número del 0 al 4.

   Carga en diferido y se puede caer sin hacer ruido: si no hay WebGL, si el modelo no llega
   o si el teléfono pide ahorrar datos, quien llama se queda con las fotos y no pasa nada.

   window.Persona3D.mount(caja, {modelo, alt}) -> Promise<{ el, state, attach, lire,
                                                            parler, big, destroy }>
   La misma interfaz que window.Persona, para que ia-tutor.js no sepa cuál de los dos le tocó.
*/
(function () {
  "use strict";
  var me = document.currentScript;
  var BASE = (me && me.src ? me.src : location.href).replace(/[?#].*$/, "").replace(/[^\/]*$/, "");

  // ---------------------------------------------------------------- las caras de la boca
  // Cada postura es una mezcla de blendshapes de ARKit. Los nombres son los estándar; más
  // abajo se buscan en el modelo con sus variantes (_L/_R, Left/Right, o uno solo).
  var VIS = {
    rep: { },
    A:  { jawOpen: .58, mouthStretch: .12 },                                     // pas, là
    E:  { jawOpen: .30, mouthSmile: .22, mouthStretch: .22 },                    // elle, mère
    I:  { jawOpen: .10, mouthSmile: .44, mouthStretch: .40, mouthUpperUp: .18 }, // ici, qui
    O:  { jawOpen: .38, mouthPucker: .42, mouthFunnel: .44 },                    // beau, porte
    U:  { jawOpen: .12, mouthPucker: .78, mouthFunnel: .52 },                    // vous, tu
    EU: { jawOpen: .22, mouthPucker: .46, mouthFunnel: .28, mouthSmile: .10 },   // deux, sœur
    // mouthClose de ARKit cierra la boca A PESAR de la mandíbula: sirve para cantar con
    // la boca abierta, no para una m. Con la mandíbula ya en cero sobra-cierra y saca
    // una mueca de enfado. Para una m basta con cerrar la mandíbula y juntar los labios.
    M:  { jawOpen: 0, mouthPress: .22 },                                         // m, b, p
    F:  { jawOpen: .08, mouthRollLower: .58, mouthUpperUp: .28 },                // f, v
    S:  { jawOpen: .12, mouthStretch: .32, mouthSmile: .14 },                    // s, z, c douce
    CH: { jawOpen: .16, mouthPucker: .42, mouthFunnel: .34 },                    // ch, j, g douce
    T:  { jawOpen: .20, mouthStretch: .16 },                                     // t, d, n, l
    K:  { jawOpen: .30 },                                                        // k, g, q
    R:  { jawOpen: .26, mouthStretch: .10 }                                      // r
  };

  var VOCALES = "aeiouyàâäéèêëîïôöùûüœ";
  var SIMPLES = {                      // una letra, una postura
    "a": "A", "à": "A", "â": "A", "ä": "A",
    "e": "E", "è": "E", "ê": "E", "ë": "E",
    "é": "I",                                            // é cierra más que è
    "i": "I", "î": "I", "ï": "I", "y": "I",
    "o": "O", "ô": "O", "ö": "O",
    "u": "U", "û": "U", "ü": "U", "ù": "U",
    "œ": "EU",
    "m": "M", "b": "M", "p": "M",
    "f": "F", "v": "F", "w": "F",
    "s": "S", "z": "S", "x": "S",
    "j": "CH",
    "t": "T", "d": "T", "n": "T", "l": "T",
    "k": "K", "q": "K",
    "r": "R"
  };
  var MUDAS = " \t\n\r.,;:!?…«»\"'()[]–—-/ ";
  // Lo que vale una vocal cuando se nasaliza: «en» y «an» se dicen igual y abren,
  // «in» y «ain» quedan a media altura, «on» redondea, «un» redondea menos.
  var NASAL = { "a": "A", "â": "A", "e": "A", "é": "E", "è": "E", "ê": "E",
                "i": "E", "î": "E", "y": "E", "o": "O", "ô": "O", "u": "EU" };
  var SILENCIO_MIN = .11;              // una pausa más corta no cierra la boca

  /* De las letras escritas a las posturas de la cara.

     El francés no se escribe como se dice, y las diferencias se ven en la boca: «bonjour»
     no cierra los labios en la n, y «comme» sí los cierra en la m. Si se va letra por letra
     sin mirar alrededor, la cara hace muecas que ningún francófono hace.

     Devuelve [{t0, t1, v}] con v = nombre de postura. */
  function visemes(car, ini, fin) {
    var n = Math.min(car.length, ini.length, fin.length), j;
    var txt = [];
    for (j = 0; j < n; j++) txt.push(String(car[j]).toLowerCase());

    function esVoc(k) { return k >= 0 && k < n && VOCALES.indexOf(txt[k]) >= 0; }
    function finPalabra(k) { return k >= n - 1 || MUDAS.indexOf(txt[k + 1]) >= 0; }

    var out = [], i = 0;
    while (i < n) {
      var c = txt[i], sig = i + 1 < n ? txt[i + 1] : "", ter = i + 2 < n ? txt[i + 2] : "";
      var v, largo = 1;

      // Un espacio entre dos palabras no es un silencio: al hablar no se cierra la boca
      // en cada hueco. Sólo las pausas de verdad la devuelven al reposo.
      if (MUDAS.indexOf(c) >= 0) v = (fin[i] - ini[i] >= SILENCIO_MIN) ? "rep" : null;

      // La h francesa no suena nunca, ni la aspirada: la boca no hace nada por ella
      else if (c === "h") v = null;

      // Vocales de dos y tres letras: un solo sonido, una sola boca
      else if ((c === "a" || c === "e") && sig === "i" && (ter === "n" || ter === "m") &&
               !esVoc(i + 3)) { v = "E"; largo = 3; }                             // main, peinture
      else if (c === "e" && sig === "a" && ter === "u") { v = "O"; largo = 3; }   // beau
      else if (c === "a" && sig === "u") { v = "O"; largo = 2; }                   // chaud
      else if (c === "o" && sig === "u") { v = "U"; largo = 2; }                   // vous
      else if (c === "e" && sig === "u") { v = "EU"; largo = 2; }                  // deux
      else if (c === "o" && sig === "i") { v = "U"; largo = 2; }                   // moi, empieza en ou
      else if (c === "a" && sig === "i") { v = "E"; largo = 2; }                   // mais
      else if (c === "e" && sig === "i") { v = "E"; largo = 2; }                   // seize

      // Consonantes de dos letras
      else if (c === "c" && sig === "h") { v = "CH"; largo = 2; }                  // chat
      else if (c === "p" && sig === "h") { v = "F"; largo = 2; }                   // photo
      else if (c === "g" && sig === "n") { v = "T"; largo = 2; }                   // ligne
      else if (c === "t" && sig === "h") { v = "T"; largo = 2; }                   // thé
      else if (c === "q" && sig === "u") { v = "K"; largo = 2; }                   // qui: la u no suena

      // Nasales: la vocal se nasaliza y la n o la m NO cierra la boca. Es la diferencia
      // entre «bon» (abierta) y «bonne» (la n suena porque le sigue una vocal).
      else if (esVoc(i) && (sig === "n" || sig === "m") && !esVoc(i + 2)) {
        // «bien» no es «bian»: la i de delante cierra la nasal
        v = (c === "e" && txt[i - 1] === "i") ? "E" : (NASAL[c] || "A");
        largo = 2;
      }

      // c y g se ablandan delante de e, i, y
      // c’ es siempre blanda: «c’est» empieza como «si», no como «qui»
      else if (c === "c") v = ("eiy'’".indexOf(sig) >= 0) ? "S" : "K";
      else if (c === "g") v = (sig === "e" || sig === "i" || sig === "y") ? "CH" : "K";
      else if (c === "ç") v = "S";

      // Consonante final muda: en francés casi todas lo son. La boca no se mueve por una
      // letra que no suena — si lo hiciera, cada palabra acabaría con un gesto de más.
      else if ("stdxzpg".indexOf(c) >= 0 && finPalabra(i)) v = null;

      // e final muda: «parle» acaba en la l, no en una e
      else if (c === "e" && finPalabra(i) && i > 0 && MUDAS.indexOf(txt[i - 1]) < 0) v = null;

      else v = SIMPLES[c] || null;

      var t1 = fin[Math.min(n - 1, i + largo - 1)];
      if (v) {
        if (out.length && out[out.length - 1].v === v) out[out.length - 1].t1 = t1;
        else out.push({ t0: ini[i], t1: t1, v: v });
      } else if (out.length) {
        out[out.length - 1].t1 = t1;              // letra muda: la anterior se alarga
      }
      i += largo;
    }
    return out;
  }

  // ------------------------------------------------------------------ gestos de la cara
  // state() recibe los mismos nombres que la versión de fotos, para no tocar ia-tutor.js
  var GESTOS = {
    repos:    { mouthSmile: .22, cheekSquint: .10 },
    neutre:   { },
    pense:    { browInnerUp: .45, browDown: .15, gazeUp: .35, gazeL: .30, mouthPucker: .18 },
    rire:     { mouthSmile: .85, jawOpen: .35, cheekSquint: .55, eyeSquint: .45, browOuterUp: .25 },
    surprise: { eyeWide: .70, browInnerUp: .70, browOuterUp: .60, jawOpen: .35 },
    salut:    { mouthSmile: .65, cheekSquint: .35, browOuterUp: .30, eyeSquint: .20 },
    bravo:    { mouthSmile: .80, cheekSquint: .50, eyeSquint: .35, browOuterUp: .40 },
    ecoute:   { browInnerUp: .25, eyeWide: .20, mouthSmile: .15 },
    doute:    { browDown: .40, browInnerUp: .30, mouthPucker: .30, eyeSquint: .25, mouthLeft: .20 }
  };

  // Mirar a un lado no es mover los dos ojos al mismo sitio: el de fuera se va hacia fuera
  // y el de dentro hacia dentro. Con el nombre genérico los ojos se separaban, cada uno
  // hacia su lado, que es exactamente la cara de un muñeco roto.
  var ALIAS = {
    gazeL:    ["eyeLookOut_L", "eyeLookOutLeft", "eyeLookIn_R", "eyeLookInRight"],
    gazeR:    ["eyeLookIn_L", "eyeLookInLeft", "eyeLookOut_R", "eyeLookOutRight"],
    gazeUp:   ["eyeLookUp_L", "eyeLookUp_R", "eyeLookUpLeft", "eyeLookUpRight", "eyeLookUp"],
    gazeDown: ["eyeLookDown_L", "eyeLookDown_R", "eyeLookDownLeft", "eyeLookDownRight", "eyeLookDown"]
  };
  var LENTOS = /^(brow|gaze|cheek|eyeSquint|eyeWide)/;   // la cara cambia despacio; la boca no

  // ---------------------------------------------------------------------- utilidades
  function soporta() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext &&
                (c.getContext("webgl2") || c.getContext("webgl")));
    } catch (e) { return false; }
  }
  function ahorra() {
    var c = navigator.connection;
    return !!(c && (c.saveData === true || /^(slow-)?2g$/.test(c.effectiveType || "")));
  }

  // Qué extensiones declara un .glb, leyendo su trozo JSON. Sirve para traerse sólo el
  // decodificador que ese archivo necesita: los tres juntos pesan más que el modelo.
  // null = no se pudo saber (un .gltf suelto, por ejemplo), y entonces se traen todos.
  function extensiones(buf) {
    try {
      var dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x46546C67) return null;          // "glTF"
      var off = 12;
      while (off + 8 <= buf.byteLength) {
        var largo = dv.getUint32(off, true), tipo = dv.getUint32(off + 4, true);
        if (tipo === 0x4E4F534A) {                                     // "JSON"
          var t = new TextDecoder().decode(new Uint8Array(buf, off + 8, largo));
          return JSON.parse(t).extensionsUsed || [];
        }
        off += 8 + largo;
      }
    } catch (e) {}
    return null;
  }
  function siHace(ext, nombre, url) {
    return (!ext || ext.indexOf(nombre) >= 0) ? import(url) : Promise.resolve(null);
  }

  // Una página puede montar dos retratos: el de la tarjeta y el del botón flotante. El
  // modelo son nueve megas, y pedirlo dos veces a la vez es pedirlo dos veces: la caché
  // del navegador no ayuda cuando las dos peticiones salen en el mismo instante.
  var bajando = {};
  function traeModelo(url) {
    if (!bajando[url]) {
      bajando[url] = fetch(url).then(function (r) {
        if (!r.ok) throw new Error("el modelo no llegó: HTTP " + r.status);
        return r.arrayBuffer();
      });
      // Un fallo no se queda cacheado: el segundo retrato merece su propio intento.
      bajando[url]["catch"](function () { delete bajando[url]; });
    }
    return bajando[url];
  }

  function mount(caja, opts) {
    opts = opts || {};
    if (!soporta()) return Promise.reject(new Error("sin webgl"));
    if (ahorra() && !opts.forzar) return Promise.reject(new Error("conexión en ahorro"));
    if (!opts.modelo) return Promise.reject(new Error("sin modelo"));
    var V = BASE + "vendor/";
    return Promise.all([
      import(V + "three.module.min.js"),
      import(V + "GLTFLoader.js"),
      traeModelo(opts.modelo)
    ]).then(function (m) {
      var buf = m[2], ext = extensiones(buf);
      return Promise.all([
        siHace(ext, "KHR_texture_basisu", V + "KTX2Loader.js"),
        siHace(ext, "KHR_draco_mesh_compression", V + "DRACOLoader.js"),
        siHace(ext, "EXT_meshopt_compression", V + "meshopt_decoder.module.js")
      ]).then(function (d) {
        // Draco y meshopt descodifican en un worker y se quedan con el buffer. Como ese
        // buffer ahora lo comparten los dos retratos, en ese caso va una copia.
        var mio = (d[0] || d[1] || d[2]) ? buf.slice(0) : buf;
        return arranca(caja, opts, m[0], m[1].GLTFLoader, mio, d[0], d[1], d[2]);
      });
    });
  }

  function arranca(caja, opts, THREE, GLTFLoader, buf, ktx2, draco, meshopt) {
    var V = BASE + "vendor/";
    var box = document.createElement("div");
    box.className = "pna3" + (opts.className ? " " + opts.className : "");
    // Sin alto propio, el <canvas> a 100% y la caja a «lo que midan sus hijos» se piden
    // la medida el uno al otro y el retrato se queda en nada.
    box.style.cssText = "position:relative;display:block;width:100%;height:100%;pointer-events:none";
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", opts.alt || "");

    var ren = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    ren.outputColorSpace = THREE.SRGBColorSpace;
    ren.domElement.style.cssText = "display:block;width:100%;height:100%";
    box.appendChild(ren.domElement);

    var scene = new THREE.Scene();
    var cam = new THREE.PerspectiveCamera(22, 1, .01, 100);
    // Luz blanda por todas partes y una principal desde arriba a la izquierda, que es de
    // donde viene la luz en sus fotos: así el 3D y el resto del sitio no se pelean.
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa0aa, 2.1));
    var key = new THREE.DirectionalLight(0xfff4e8, 1.9); key.position.set(-1.2, 1.6, 2.4);
    var fill = new THREE.DirectionalLight(0xdfe8ff, .55); fill.position.set(1.8, .2, 1.2);
    scene.add(key); scene.add(fill);

    var raiz = null, tete = null, mallas = [], cache = {};

    // Un nombre lógico ("mouthSmile") puede estar en el modelo como mouthSmile, mouthSmile_L
    // y mouthSmile_R, o como mouthSmileLeft/Right. Se resuelve una vez y se guarda.
    function mandos(nombre) {
      if (cache[nombre]) return cache[nombre];
      var lista = [], re;
      if (ALIAS[nombre]) {
        var set = {};
        ALIAS[nombre].forEach(function (a) { set[a.toLowerCase()] = 1; });
        re = { test: function (k) { return set[String(k).toLowerCase()] === 1; } };
      } else {
        re = new RegExp("^" + nombre + "(_?(l|r|left|right))?$", "i");
      }
      mallas.forEach(function (m) {
        Object.keys(m.morphTargetDictionary).forEach(function (k) {
          if (re.test(k)) lista.push([m, m.morphTargetDictionary[k]]);
        });
      });
      cache[nombre] = lista;
      return lista;
    }

    var loader = new GLTFLoader();
    try {
      if (ktx2) loader.setKTX2Loader(new ktx2.KTX2Loader().setTranscoderPath(V + "basis/").detectSupport(ren));
      if (draco) loader.setDRACOLoader(new draco.DRACOLoader().setDecoderPath(V + "draco/"));
      if (meshopt) loader.setMeshoptDecoder(meshopt.MeshoptDecoder);
    } catch (e) {}

    return new Promise(function (ok, mal) {
      var carpeta = opts.modelo.replace(/[?#].*$/, "").replace(/[^\/]*$/, "");
      loader.parse(buf, carpeta, function (gltf) {
        raiz = gltf.scene;
        raiz.traverse(function (o) {
          if (o.isMesh && o.morphTargetDictionary) mallas.push(o);
          if (!tete && o.isBone && /head|t[eê]te|cabeza/i.test(o.name || "")) tete = o;
        });
        if (!mallas.length) return mal(new Error("el modelo no trae blendshapes"));

        // Un glTF que no trae textura de rugosidad se queda con el 1 de fábrica: mate del
        // todo, sin un reflejo. En la piel da igual, porque esa sí trae su propio mapa; el
        // pelo en cambio sale como una mancha negra recortada. Con algo de brillo vuelven
        // a verse los mechones y la cabeza deja de parecer un casco.
        raiz.traverse(function (o) {
          var m = o.isMesh && o.material;
          if (m && !m.roughnessMap && m.roughness === 1 &&
              /hair|cheveu|pelo/i.test(m.name || o.name || "")) m.roughness = .34;
        });
        scene.add(raiz);
        try { ok(instancia()); } catch (e) { mal(e); }
      }, null, function (e) { mal(e || new Error("no se pudo cargar el modelo")); });
    });

    function instancia() {
      // deseo: a dónde queremos llegar.  actual: dónde estamos.  Se acercan solos.
      var deseo = {}, actual = {};
      function suma(mapa) {
        Object.keys(mapa).forEach(function (n) { deseo[n] = (deseo[n] || 0) + mapa[n]; });
      }
      // La boca la manda el visema, no el gesto: si se sumaran, una sonrisa de fondo
      // impediría cerrar los labios en una m.
      function manda(mapa) { Object.keys(mapa).forEach(function (n) { deseo[n] = mapa[n]; }); }

      var lettres = null, lettreI = 0, segPrev = -1;
      var son = null, faux = false, geste = null, minuteur = 0, raf = 0;
      var hocheJusqua = 0, clinJusqua = 0, prochainClin = 0;
      var mirX = 0, mirY = 0, mirHasta = 0, antes = 0;
      var TAU_BOCA = 65, TAU_CARA = 180;      // ms para cubrir el 95% del camino

      function encuadra() {
        var w = box.clientWidth || 300, h = box.clientHeight || 390;
        ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.big ? 2 : 1.5));
        ren.setSize(w, h, false);
        cam.aspect = w / h; cam.updateProjectionMatrix();
      }

      // Encuadre: la cara llena el alto de la caja, de frente. Se mide sobre las mallas que
      // tienen blendshapes, que son justo las de la cabeza — en un cuerpo entero el centro
      // del modelo cae en el pecho, y la cámara se quedaba mirando el cuello.
      // A mano, vértice a vértice: la caja envolvente que calcula three incluye hasta dónde
      // llegaría la malla con TODAS las blendshapes a tope a la vez. Para una cara eso es
      // una caja catorce veces mayor que la cabeza, y la cámara se iba a tomar el aire.
      var caja3 = new THREE.Box3(), pv = new THREE.Vector3();
      mallas.forEach(function (m) {
        var pos = m.geometry.getAttribute("position");
        if (!pos) return;
        m.updateWorldMatrix(true, false);
        for (var i = 0; i < pos.count; i++) {
          caja3.expandByPoint(pv.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
        }
      });
      if (caja3.isEmpty()) caja3.setFromObject(raiz);
      var mira = caja3.getCenter(new THREE.Vector3());
      var tam = caja3.getSize(new THREE.Vector3());
      var alto = Math.max(tam.y, tam.x * (box.clientHeight || 390) / (box.clientWidth || 300));
      var dist = (alto * .62) / Math.tan(cam.fov * Math.PI / 360);
      cam.position.set(mira.x, mira.y, caja3.max.z + dist);
      cam.lookAt(mira);
      // Los planos de corte se ponen DESPUÉS de saber a qué distancia queda el modelo:
      // un modelo en centímetros se va a cien unidades de la cámara, y con el «far» de
      // fábrica el retrato quedaba entero por detrás del recorte — lienzo en blanco.
      cam.near = Math.max(.01, dist * .05);
      cam.far = dist * 4 + tam.length();
      cam.updateProjectionMatrix();

      function boucle(t) {
        raf = requestAnimationFrame(boucle);
        if (!antes) { antes = t; prochainClin = t + 1400 + Math.random() * 3000; }
        var dt = Math.min(250, t - antes); antes = t;

        var suena = (son && !son.paused && !son.ended) ? son : null;
        if (!suena && window.__ttsAudio) {
          try { var x = window.__ttsAudio(); if (x && !x.paused && !x.ended) suena = x; } catch (e) {}
        }
        var parle = !!suena || faux;

        // ------- lo que queremos que haga la cara en este instante -------
        Object.keys(deseo).forEach(function (k) { deseo[k] = 0; });
        suma(GESTOS[geste || "repos"] || {});

        var abierto = 0;
        if (parle) {
          var v = "rep";
          if (lettres && suena) {
            var ahora = suena.currentTime;
            while (lettreI > 0 && lettres[lettreI].t0 > ahora) lettreI--;
            while (lettreI < lettres.length - 1 && lettres[lettreI].t1 <= ahora) lettreI++;
            v = lettres[lettreI].v;
            if (lettreI !== segPrev) {
              // al empezar una frase: un gesto de cabeza y, casi la mitad de las veces, un parpadeo
              if (segPrev >= 0 && lettres[segPrev].v === "rep") {
                hocheJusqua = t + 420;
                if (!clinJusqua && Math.random() < .45) prochainClin = t + 80;
              }
              segPrev = lettreI;
            }
          } else {
            // sin marcas de tiempo (la voz del aparato): dos ritmos que no cuadran, para que
            // no se note un bucle. No es exacto, pero tampoco se queda con la boca quieta.
            var r = Math.abs(Math.sin(t / 118) * .6 + Math.sin(t / 193) * .4);
            v = r > .72 ? "A" : r > .45 ? "E" : r > .22 ? "O" : "M";
          }
          manda(VIS[v] || {});
          abierto = (VIS[v] || {}).jawOpen || 0;
        }

        // ------- parpadeo -------
        if (!clinJusqua && t > prochainClin) {
          clinJusqua = t + 140;
          prochainClin = t + 2600 + Math.random() * 4200;
          if (Math.random() < .18) prochainClin = t + 420;      // de vez en cuando, doble
        }
        if (clinJusqua) {
          deseo.eyeBlink = Math.max(0, 1 - Math.abs((clinJusqua - t) / 140 - .5) * 2);
          if (t > clinJusqua) clinJusqua = 0;
        }

        // ------- la mirada no se queda clavada -------
        if (t > mirHasta) {
          mirHasta = t + (parle ? 900 : 1800) + Math.random() * 2200;
          mirX = (Math.random() - .5) * .5;
          mirY = (Math.random() - .5) * .36;
        }
        deseo[mirX > 0 ? "gazeL" : "gazeR"] = (deseo[mirX > 0 ? "gazeL" : "gazeR"] || 0) + Math.abs(mirX);
        deseo[mirY > 0 ? "gazeUp" : "gazeDown"] = (deseo[mirY > 0 ? "gazeUp" : "gazeDown"] || 0) + Math.abs(mirY);

        // ------- cada mando se acerca a lo suyo, cada uno a su ritmo -------
        // La boca llega deprisa (la mandíbula es ligera); las cejas y los ojos van lentos,
        // porque una expresión que cambia de golpe es lo que delata a un muñeco.
        var kb = 1 - Math.pow(.05, dt / TAU_BOCA), kc = 1 - Math.pow(.05, dt / TAU_CARA);
        Object.keys(deseo).forEach(function (n) {
          var a = actual[n] || 0;
          a += (deseo[n] - a) * (LENTOS.test(n) ? kc : kb);
          if (Math.abs(deseo[n] - a) < .003) a = deseo[n];
          actual[n] = a;
          var l = mandos(n);
          for (var i = 0; i < l.length; i++) l[i][0].morphTargetInfluences[l[i][1]] = a;
        });

        // ------- la cabeza: respira, se balancea y asiente -------
        var resp = Math.sin(t / 2000) * .010 + Math.sin(t / 3100) * .004;
        var bal = Math.sin(t / 3600) * .030 + Math.sin(t / 5300) * .016;
        var hoche = hocheJusqua > t ? Math.sin((1 - (hocheJusqua - t) / 420) * Math.PI) * .07 : 0;
        var saut = parle ? Math.sin(t / 150) * .012 * Math.min(1, abierto * 2.2) : 0;
        var obj = tete || raiz;
        obj.rotation.y = bal + mirX * .5;
        obj.rotation.x = resp + hoche + saut + mirY * .3;
        obj.rotation.z = bal * .35;

        ren.render(scene, cam);
      }

      function state(nom, ms) {
        clearTimeout(minuteur);
        geste = (nom && GESTOS[nom] && nom !== "repos") ? nom : null;
        if (geste && ms) minuteur = setTimeout(function () {
          if (geste === nom) geste = null;
        }, ms);
        return inst;
      }

      var inst = {
        el: box,
        state: state,
        attach: function (a) {
          son = a || null;
          if (!a) { lettres = null; lettreI = 0; segPrev = -1; }
          return inst;
        },
        parler: function (on) { faux = !!on; return inst; },
        lire: function (al) {
          lettres = null; lettreI = 0; segPrev = -1;
          try {
            if (al && al.characters && al.characters.length) {
              lettres = visemes(al.characters, al.character_start_times_seconds,
                                al.character_end_times_seconds);
            }
          } catch (e) { lettres = null; }
          return inst;
        },
        big: function (on) { opts.big = !!on; encuadra(); return inst; },
        destroy: function () {
          cancelAnimationFrame(raf); clearTimeout(minuteur);
          try { ren.dispose(); } catch (e) {}
          box.remove();
        },
        // para las pruebas: qué mandos están puestos ahora mismo, y cuáles no existen
        _mandos: function () {
          var o = {};
          Object.keys(actual).forEach(function (k) { if (actual[k] > .01) o[k] = +actual[k].toFixed(3); });
          return o;
        },
        _faltan: function () {
          var pedidos = {}, faltan = [];
          Object.keys(GESTOS).forEach(function (g) { Object.keys(GESTOS[g]).forEach(function (k) { pedidos[k] = 1; }); });
          Object.keys(VIS).forEach(function (g) { Object.keys(VIS[g]).forEach(function (k) { pedidos[k] = 1; }); });
          ["eyeBlink", "gazeL", "gazeR", "gazeUp", "gazeDown"].forEach(function (k) { pedidos[k] = 1; });
          Object.keys(pedidos).forEach(function (k) { if (!mandos(k).length) faltan.push(k); });
          return faltan;
        },
        _visemes: function () { return lettres; },
        _raiz: function () { return raiz; },
        _camara: function () {
          return { caja: [caja3.min.toArray().map(function (x) { return +x.toFixed(3); }),
                          caja3.max.toArray().map(function (x) { return +x.toFixed(3); })],
                   cam: cam.position.toArray().map(function (x) { return +x.toFixed(3); }),
                   mira: mira.toArray().map(function (x) { return +x.toFixed(3); }),
                   lienzo: [ren.domElement.width, ren.domElement.height] };
        },
        _mallas: function () {
          return mallas.map(function (m) {
            var b = new THREE.Box3().setFromObject(m);
            return { nom: m.name, morfos: Object.keys(m.morphTargetDictionary).length,
                     min: b.min.toArray().map(function (x) { return +x.toFixed(2); }),
                     max: b.max.toArray().map(function (x) { return +x.toFixed(2); }) };
          });
        }
      };

      (caja || document.body).appendChild(box);
      encuadra();
      if (window.ResizeObserver) new ResizeObserver(encuadra).observe(box);
      else window.addEventListener("resize", encuadra);
      // Dibujar cuesta batería, y en esta página hay dos retratos: el de la tarjeta y el
      // del botón flotante. El que está fuera de la pantalla no se dibuja — ni cuando la
      // pestaña se va al fondo, ni cuando la alumna ha bajado y ya no lo tiene delante.
      var aqui = true;
      function manda() {
        var debe = aqui && !document.hidden;
        if (debe && !raf) { antes = 0; raf = requestAnimationFrame(boucle); }
        else if (!debe && raf) { cancelAnimationFrame(raf); raf = 0; }
      }
      raf = requestAnimationFrame(boucle);
      document.addEventListener("visibilitychange", function () { manda(); });
      if (window.IntersectionObserver) {
        new IntersectionObserver(function (e) {
          aqui = e[e.length - 1].isIntersecting;
          manda();
        }, { rootMargin: "120px" }).observe(box);
      }
      return inst;
    }
  }

  window.Persona3D = { mount: mount, visemes: visemes, VIS: VIS, GESTOS: GESTOS, base: BASE };
})();
