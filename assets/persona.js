/* El personaje: Karla, recortada y viva.

   Tres capas superpuestas que siempre están alineadas, porque las fotos se tomaron con
   el mismo encuadre al píxel: el cuerpo entero, los ojos y la boca. Cambiar sólo los ojos
   deja parpadear sin tocar la boca, y cambiar sólo la boca deja hablar sin congelar la cara.

   Respira y se balancea siempre. Parpadea sola. Mueve los labios con el nivel real del
   audio que esté sonando. Las reacciones (pensar, reír, saludar, bravo) cambian el cuerpo
   entero y por eso tapan los ojos y la boca mientras duran.

   Los archivos van en dos resoluciones: las "_s" para el personaje pequeño, que son las
   únicas que se cargan al entrar, y las grandes sólo cuando el estudiante lo agranda.

   window.Persona.mount(caja, opts) -> { el, state(nombre, ms), attach(audio), lire(alineacion),
                                         parler(bool), big(bool), destroy() }
*/
(function () {
  "use strict";
  var me = document.currentScript;
  var BASE = (me && me.src ? me.src : location.href).replace(/[?#].*$/, "").replace(/[^\/]*$/, "") + "persona/";

  var W = 402, H = 528;                       // el recorte del cuerpo, en píxeles del original
  // las cajas de boca y ojos, en fracción del cuerpo: medidas diferenciando los fotogramas
  var MOUTH = { l: 142 / W, t: 123 / H, w: 170 / W, h: 107 / H };
  var EYES  = { l: 127 / W, t:  56 / H, w: 200 / W, h: 104 / H };
  // Cinco fotos puestas de la menos a la más abierta. La apertura es un número con
  // decimales que viaja por la escalera: se pintan las dos fotos vecinas fundidas, y la
  // quijada baja lo que pida esa altura. El número «j» de cada foto no es un gusto: es
  // dónde cae la sombra de debajo del mentón, medida en la propia foto.
  var BOUCHES = [
    { n: "m_e",     j: .15 },   // apenas separados: el peldaño más bajo
    { n: "m_le",    j: .54 },   // media
    { n: "m_o",     j: .62 },   // redonda y abierta
    { n: "m_ah",    j: .92 },   // abierta
    { n: "m_oh",    j: 1.0 }    // del todo
  ];
  // La boca cerrada del todo no está: mientras habla los labios nunca llegan a juntarse,
  // que es lo que hace una boca de dibujo animado. En la carpeta hay seis bocas más
  // —m_repos, m_mmm, m_ou, m_je, m_i, m_sourire— que no están en la escalera: son
  // peldaños de repuesto. Sólo se descargan las que estén aquí arriba.
  var TOPE = BOUCHES.length - 1;
  // La quijada que pide una altura cualquiera de la escalera: cada foto trae la suya, y
  // entre dos peldaños se reparte igual que se reparten las fotos. Antes salía del sitio
  // en la lista, y entonces una boca pequeña y redonda pedía media mandíbula sin motivo.
  function quijada(v) {
    if (v <= 0) return 0;
    if (v >= TOPE) return BOUCHES[TOPE].j;
    var i = Math.floor(v);
    return BOUCHES[i].j + (BOUCHES[i + 1].j - BOUCHES[i].j) * (v - i);
  }
  var PLEIN = { l: 0, t: 0, w: 1, h: 1 };                            // el cuerpo entero
  // Los mismos óvalos que las máscaras de CSS, en números: radio x, radio y, y del foco.
  var MASC_BOUCHE = [.58, .54, .52], MASC_YEUX = [.64, .50, .50];

  // ---------- del texto al ritmo ----------
  // La boca no deletrea. No intenta decir la letra que suena: se abre y se cierra al
  // compás de lo que se está diciendo, como en los dibujos animados. De las marcas de
  // tiempo de la voz sólo saca una cosa, CUÁNDO suena una vocal, porque una vocal es una
  // sílaba y una sílaba es un golpe de boca. Las vocales la abren, el resto la cierra.
  //
  // Lo que se probó antes y no vale: con el volumen, la m de "comme" suena fuerte y pedía
  // boca abierta cuando los labios tienen que estar pegados. Y con una forma por fonema
  // sale una lectura literal, que es justo lo que no se quiere.
  var VOYELLES = "a\u00e1\u00e0\u00e2e\u00e9\u00e8\u00ea\u00ebi\u00ed\u00ee\u00efo\u00f3\u00f4\u00f6u\u00fa\u00fb\u00fcy\u0153\u00e6";
  var BILABIALES = "mbp";          // los labios se juntan todo lo que da el peldaño de abajo
  // Qué peldaño toca cada vocal, por turnos. Dos seguidas nunca abren igual, y la vuelta
  // es larga y sin orden para que no se note el bucle dentro de una frase: con cuatro
  // alturas en fila la boca repetía el mismo dibujo cada segundo y parecía un metrónomo.
  // Encima, una vocal larga sube un peldaño y una muy corta baja otro.
  var ABERTURAS = [4, 2, 3, 1, 4, 3, 1, 2, 4, 1, 3, 2];
  var CONSONNE = 0;                // una consonante deja la boca en el peldaño de abajo
  var MUDAS = " \t\n\r.,;:!?\u2026\u00ab\u00bb\"'()[]-\u2013\u2014/";
  var SILENCIO_MIN = 0.11;         // una pausa más corta que esto no cierra la boca

  function estVoyelle(c) { return VOYELLES.indexOf(c) >= 0; }

  // Cuánto dura una vocal de las normales en esta frase: la vara con la que se mide si
  // una vocal es larga o corta. La mediana y no el promedio, que una sola vocal
  // larguísima al final de la frase no tuerza la medida de todas las demás.
  function duracionTipica(car, ini, fin, n) {
    var d = [], i;
    for (i = 0; i < n; i++) {
      if (estVoyelle(String(car[i]).toLowerCase())) d.push(fin[i] - ini[i]);
    }
    if (!d.length) return 0;
    d.sort(function (a, b) { return a - b; });
    return d[d.length >> 1] || 0;
  }

  // Devuelve [{t0, t1, m}] a partir de la alineación que manda la voz: por cada tramo,
  // en qué peldaño de la escalera está la boca.
  function visemes(car, ini, fin) {
    var n = Math.min(car.length, ini.length, fin.length), v = new Array(n), i, c;
    var tipica = duracionTipica(car, ini, fin, n), turno = 0, antes = "";
    for (i = 0; i < n; i++) {
      c = String(car[i]).toLowerCase();
      if (MUDAS.indexOf(c) >= 0) { v[i] = -1; antes = c; continue; }       // silencio
      if (BILABIALES.indexOf(c) >= 0) { v[i] = 0; antes = c; continue; }   // m, b, p: cerrada
      if (!estVoyelle(c)) { v[i] = CONSONNE; antes = c; continue; }        // el resto cierra
      // Un grupo de vocales —"eau", "ou", "ai"— es una sola sílaba: un solo golpe de
      // boca, no uno por letra. Mientras sigan llegando vocales, la boca no cambia.
      if (estVoyelle(antes)) { v[i] = v[i - 1]; antes = c; continue; }
      var a = ABERTURAS[turno++ % ABERTURAS.length];
      if (tipica) {
        var r = (fin[i] - ini[i]) / tipica;
        if (r > 1.35) a++;
        else if (r < .7) a--;
      }
      v[i] = Math.max(1, Math.min(TOPE, a));
      antes = c;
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
  // ---------- la mandíbula ----------
  // En coordenadas del retrato: 0..1 de izquierda a derecha, 0..1 de arriba abajo.
  // Por encima de la bisagra —el labio de arriba— no se mueve nada. El máximo cae en la
  // barbilla. El cuello se queda quieto. De lado a lado, el centro de la cara baja entero
  // y las orejas ni se enteran: por eso el pelo no se arrastra.
  var MACHOIRE = { bisagra: .305, barbilla: .435, cuello: .520,
                   centro: .565, media: .170, amp: .040 };
  var REJILLA = [40, 54];                 // columnas y filas de la malla

  var VERT = [
    "attribute vec2 aPos;",
    "uniform vec4 uRect;",                // l, t, ancho, alto de la capa, en el retrato
    "uniform float uJaw;",
    "uniform vec3 uCorte;",               // bisagra, barbilla, cuello
    "uniform vec3 uLado;",                // centro, media anchura, amplitud
    "varying vec2 vUv;",
    "void main() {",
    "  vUv = aPos;",
    "  vec2 p = uRect.xy + aPos * uRect.zw;",
    "  float v = smoothstep(uCorte.x, uCorte.y, p.y) - smoothstep(uCorte.y, uCorte.z, p.y);",
    "  float h = 1.0 - smoothstep(0.0, 1.0, min(abs(p.x - uLado.x) / uLado.y, 1.0));",
    "  p.y += uJaw * uLado.z * v * h;",
    "  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);",
    "}"
  ].join("\n");

  // Dos fotos y una mezcla: así la boca pasa de una a la siguiente derritiéndose en vez
  // de saltar, y el cuerpo cambia de gesto con un fundido en lugar de un corte.
  var FRAG = [
    "precision mediump float;",
    "varying vec2 vUv;",
    "uniform sampler2D uA, uB;",
    "uniform float uMezcla, uAlfa;",
    "uniform vec4 uMascara;",             // radio x, radio y, foco y, 1 = recortar
    "void main() {",
    "  vec4 c = mix(texture2D(uA, vUv), texture2D(uB, vUv), uMezcla);",
    "  if (uMascara.w > .5) {",
    "    float d = length((vUv - vec2(.5, uMascara.z)) / uMascara.xy);",
    "    c *= 1.0 - smoothstep(.52, 1.0, d);",
    "  }",
    "  gl_FragColor = c * uAlfa;",
    "}"
  ].join("\n");

  // Pinta las mismas tres fotos de siempre, pero sobre una rejilla que se deforma. Un
  // recorte de boca sobre una cara quieta se delata por bien que esté recortado: lo que
  // falta no es la boca, es la mandíbula. Sin WebGL devuelve null y todo sigue como antes.
  function pintorMalla(box) {
    var cv = document.createElement("canvas");
    cv.className = "pna-l";
    var gl = null, opciones = { alpha: true, premultipliedAlpha: true,
                                antialias: true, depth: false };
    try {
      gl = cv.getContext("webgl", opciones) || cv.getContext("experimental-webgl", opciones);
    } catch (e) { gl = null; }
    if (!gl) return null;

    function compila(tipo, src) {
      var sh = gl.createShader(tipo);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    }
    var vs = compila(gl.VERTEX_SHADER, VERT), fs = compila(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    var pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);

    // Una sola rejilla en 0..1 que cada capa estira a su rectángulo: no hace falta una
    // malla por capa, y así las tres se deforman exactamente con el mismo campo.
    var nx = REJILLA[0], ny = REJILLA[1], pos = [], idx = [], i, j;
    for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) pos.push(i / nx, j / ny);
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(pr, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

    var u = {};
    ["uRect", "uJaw", "uCorte", "uLado", "uA", "uB", "uMezcla", "uAlfa", "uMascara"]
      .forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    gl.uniform3f(u.uCorte, MACHOIRE.bisagra, MACHOIRE.barbilla, MACHOIRE.cuello);
    gl.uniform3f(u.uLado, MACHOIRE.centro, MACHOIRE.media, MACHOIRE.amp);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // las fotos van premultiplicadas

    // Una textura por <img>. big() cambia el src del mismo objeto, así que se recarga
    // cuando el src ya no es el que se subió.
    var cache = [];
    function sube(t, im) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    function textura(im) {
      if (!im || !im.complete || !im.naturalWidth) return null;
      for (var k = 0; k < cache.length; k++) {
        if (cache[k][0] !== im) continue;
        if (cache[k][2] !== im.currentSrc && cache[k][2] !== im.src) {
          sube(cache[k][1], im); cache[k][2] = im.src;
        }
        return cache[k][1];
      }
      var t = gl.createTexture();
      sube(t, im);
      cache.push([im, t, im.src]);
      return t;
    }

    var anchoP = 0, altoP = 0;
    function mide() {
      var r = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round((box.clientWidth || 0) * r), h = Math.round((box.clientHeight || 0) * r);
      if (!w || !h) return false;
      if (w !== anchoP || h !== altoP) { anchoP = w; altoP = h; cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h);
      return true;
    }

    function capa(rect, a, b, mezcla, alfa, mascara) {
      var ta = textura(a), tb = textura(b);
      if (!ta) { ta = tb; mezcla = 1; }
      if (!tb) { tb = ta; mezcla = 0; }
      if (!ta) return;
      gl.uniform4f(u.uRect, rect.l, rect.t, rect.w, rect.h);
      gl.uniform1f(u.uMezcla, mezcla);
      gl.uniform1f(u.uAlfa, alfa);
      if (mascara) gl.uniform4f(u.uMascara, mascara[0], mascara[1], mascara[2], 1);
      else gl.uniform4f(u.uMascara, 1, 1, .5, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ta);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tb);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }

    return {
      el: cv,
      pinta: function (e) {
        if (!mide()) return;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(u.uJaw, e.jaw);
        capa(PLEIN, e.corpsA, e.corpsB, e.corpsK, 1, null);
        if (e.boucheA) capa(MOUTH, e.boucheA, e.boucheB, e.boucheK, 1, MASC_BOUCHE);
        if (e.yeuxA && e.yeuxAlfa > .01) capa(EYES, e.yeuxA, e.yeuxA, 0, e.yeuxAlfa, MASC_YEUX);
      },
      destroy: function () {
        var p = gl.getExtension("WEBGL_lose_context");
        if (p) try { p.loseContext(); } catch (e) {}
        cv.remove();
      }
    };
  }

  function style() {
    if (css) return; css = true;
    var s = document.createElement("style");
    s.id = "persona-css";
    s.textContent =
      ".pna{position:relative;display:block;pointer-events:none;" +
        "aspect-ratio:" + W + "/" + H + ";transform-origin:50% 92%;will-change:transform}" +
      ".pna img{position:absolute;display:block;image-rendering:auto}" +
      ".pna .pna-l{position:absolute;inset:0;width:100%;height:100%;display:block}" +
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
    // Con malla las fotos no se pegan en la página: se suben a la tarjeta gráfica y se
    // pintan sobre la rejilla. Los <img> siguen existiendo —son la descarga y la caché—
    // pero se quedan fuera del documento.
    var malla = opts.plano ? null : pintorMalla(box);
    if (malla) box.appendChild(malla.el);
    function src(nom) { return BASE + nom + (grand ? "" : "_s") + ".png"; }

    function img(cls, nom, pere) {
      var i = new Image();
      i.className = cls; i.alt = ""; i.decoding = "async";
      if (nom) i.src = src(nom);
      if (!malla) (pere || box).appendChild(i);
      return i;
    }

    var mw = document.createElement("div"); mw.className = "pna-mw";
    var mi = document.createElement("div"); mi.className = "pna-mi";
    mw.appendChild(mi); if (!malla) box.appendChild(mw);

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
          // El fundido arranca cuando la foto nueva ya se puede pintar, no cuando se pide:
          // la primera vez que sale un gesto su archivo aún está bajando, y el reloj se
          // habría gastado entero antes de tener nada que fundir.
          if (malla && antes && antes !== i) { corpsAntes = antes; corpsT = performance.now(); }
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
    // Con malla los fundidos los lleva el reloj y no CSS: hay que saber de qué foto se
    // viene y cuándo empezó el cambio.
    var corpsAntes = null, corpsT = 0, FOND_CORPS = 160, coutMalla = 0;
    var yeuxDerniers = null, yeuxT = 0, FOND_YEUX = 90, boucheV = -1;

    // ojos y boca: se montan cuando se usan
    var yeux = {}, bouches = {}, yeuxActif = null, boucheActive = null;
    function yeuxImg(nom) { return yeux[nom] || (yeux[nom] = img("pna-y", nom)); }
    function boucheImg(nom) { return bouches[nom] || (bouches[nom] = img("pna-m", nom, mi)); }
    function montreYeux(nom) {
      if (malla && (!!nom) !== (!!yeuxActif)) yeuxT = performance.now();
      if (yeuxActif && yeuxActif !== (nom && yeux[nom])) yeuxActif.classList.remove("on");
      yeuxActif = nom ? yeuxImg(nom) : null;
      if (yeuxActif) { yeuxDerniers = yeuxActif; yeuxActif.classList.add("on"); }
    }
    function montreBouche(n) {
      var nom = n < 0 ? null : BOUCHES[n].n;
      if (boucheActive && boucheActive !== (nom && bouches[nom])) boucheActive.classList.remove("on");
      boucheActive = nom ? boucheImg(nom) : null;
      if (boucheActive) boucheActive.classList.add("on");
    }
    // La apertura es un número con decimales; la foto es la más cercana y la diferencia
    // la pone la quijada estirándose. Siete fotos dan un movimiento seguido, no siete saltos.
    var pose = "";
    function poseBouche(v) {
      boucheV = v;
      if (malla) return;
      var i = Math.round(v), f = v - i;
      montreBouche(i);
      var p = "translateY(" + (f * 3.2).toFixed(2) + "%) scaleY(" + (1 + f * .18).toFixed(3) + ")";
      if (p !== pose) { pose = p; mi.style.transform = p; }
    }
    function precharge() {                     // bocas: al primer intento de hablar
      if (chargees.bouches) return;
      chargees.bouches = 1;
      BOUCHES.forEach(function (b) { boucheImg(b.n); });
    }

    // ---------- bucle ----------
    var audio = null, geste = null, minuteur = 0, raf = 0, faux = false;
    var lettres = null, lettreI = 0, segPrev = -1;   // visemas en curso, y por dónde va
    var hocheJusqua = 0, HOCHE_MS = 420;    // el asentimiento de cabeza al empezar una frase
    var pasoT = 0, TAU_MS = 70;             // lo que tarda la quijada en llegar (95%)
    var lisse = 0, pic = 0, courant = -1, alterne = 0, faux0 = 0;
    var prochainClin = performance.now() + 1200 + Math.random() * 3000, clinJusqua = 0, clinPhase = 0;

    // Sin marcas de tiempo sólo queda el volumen: se reparte en cuatro alturas, con una
    // boca redonda de vez en cuando para que no suba y baje siempre por el mismo sitio.
    function choisir(n) {
      var r = pic > .012 ? n / pic : 0;
      if (r >= .78) return TOPE;               // del todo
      if (r >= .46) return (alterne++ % 3 === 2) ? 2 : 3;   // media, y una redonda a veces
      if (r >= .17) return 1;
      return 0;                                // apenas separados
    }

    function boucle(t) {
      raf = requestAnimationFrame(boucle);
      paso(t);
      if (malla) pinta(t);
    }

    // Lo que la malla dibuja este cuadro: de qué foto a cuál, por dónde va el fundido, y
    // cuánto ha bajado la mandíbula. La apertura de la boca y la mandíbula son el mismo
    // número: una boca abierta sin quijada bajada es justo lo que se notaba.
    function pinta(t) {
      var kc = corpsAntes ? Math.min(1, (t - corpsT) / FOND_CORPS) : 1;
      if (kc >= 1) corpsAntes = null;
      var ky = Math.min(1, (t - yeuxT) / FOND_YEUX);
      var v = boucheV, i = -1, f = 0;
      if (v >= 0) {
        v = Math.min(BOUCHES.length - 1, Math.max(0, v));
        i = Math.floor(v); f = v - i;
        if (i > BOUCHES.length - 2) { i = BOUCHES.length - 2; f = 1; }
      }
      var t0 = performance.now();
      malla.pinta({
        jaw: v >= 0 ? quijada(v) : 0,
        corpsA: corpsAntes || corpsActif, corpsB: corpsActif, corpsK: kc,
        boucheA: i < 0 ? null : boucheImg(BOUCHES[i].n),
        boucheB: i < 0 ? null : boucheImg(BOUCHES[i + 1].n),
        boucheK: f,
        yeuxA: yeuxActif || yeuxDerniers,
        yeuxAlfa: yeuxActif ? ky : 1 - ky
      });
      coutMalla = coutMalla * .95 + (performance.now() - t0) * .05;
    }

    function paso(t) {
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
      // para las pruebas: qué está pintando ahora mismo
      _etat: function () {
        return { malla: !!malla, ms: +coutMalla.toFixed(3), bouche: +boucheV.toFixed(3),
                 foto: boucheV < 0 ? null : BOUCHES[Math.round(Math.min(TOPE, Math.max(0, boucheV)))].n,
                 jaw: boucheV >= 0 ? +quijada(Math.min(TOPE, Math.max(0, boucheV))).toFixed(3) : 0,
                 corps: corpsActif && corpsActif.getAttribute("src"),
                 yeux: yeuxActif && yeuxActif.getAttribute("src") };
      },
      destroy: function () {
        cancelAnimationFrame(raf); clearTimeout(minuteur);
        if (malla) malla.destroy();
        box.remove();
      }
    };

    (caja || document.body).appendChild(box);
    raf = requestAnimationFrame(boucle);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (!raf) raf = requestAnimationFrame(boucle);
    });
    return inst;
  }

  // _bouches y _visemes quedan a la vista para poder comprobar el ritmo sin hacer hablar
  // a nadie: dale una frase y dice en qué peldaño está la boca en cada tramo.
  window.Persona = { mount: mount, base: BASE, ratio: W + " / " + H,
                     _bouches: BOUCHES,
                     _visemes: function (txt, dur) {
                       var c = String(txt).split(""), ini = [], fin = [], k;
                       var paso = (dur || c.length * .075) / c.length;
                       for (k = 0; k < c.length; k++) { ini.push(k * paso); fin.push((k + 1) * paso); }
                       return visemes(c, ini, fin).map(function (g) { return g.m; });
                     } };
})();
