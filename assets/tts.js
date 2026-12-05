/* Natural voices for the whole site.
   The lessons speak through window.speechSynthesis. This file intercepts speak(): when the text has a
   pre-generated MP3 (Azure neural voices, Quebec French, see tts-build/), the MP3 plays instead, with the
   same events (start, boundary, end) so pause buttons and progress bars keep working.
   Texts without an MP3 still use the device voice. */
(function(){
  var ss = window.speechSynthesis;
  if(!ss || ss.__ttsPatched) return;
  ss.__ttsPatched = true;
  var me = document.currentScript;
  var BASE = (me && me.src ? me.src : location.href).replace(/[^\/]*$/, "") + "tts/";
  var manifest = null;
  // no-cache : el navegador revalida el manifiesto antes de usarlo. Sin esto, un alumno
  // que ya tenía la página en caché seguía sin oír los MP3 nuevos.
  fetch(BASE + "manifest.json", {cache: "no-cache"}).then(function(r){ return r.ok ? r.json() : null; }).then(function(m){ manifest = m; }).catch(function(){});

  // same steps as norm() in tts-build/generate.py: decode HTML entities (some lessons double-escape them),
  // drop leftover tags and circled numbers, collapse whitespace
  var deco = document.createElement("textarea");
  function norm(t){
    t = String(t == null ? "" : t);
    for(var i = 0; i < 2 && /&[#a-zA-Z0-9]+;/.test(t); i++){ deco.innerHTML = t; t = deco.value; }
    return t.replace(/<\/?[a-zA-Z][^>]*>/g, "").replace(/[\u2460-\u24ff]/g, "").replace(/\s+/g, " ").trim();
  }
  function cyrb53(str, seed){
    seed = seed || 0;
    var h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for(var i = 0, ch; i < str.length; i++){
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  window.__ttsKey = function(t){ return cyrb53(norm(t)); };

  // ¿hay MP3 para este texto? true / false / null mientras el manifiesto no ha llegado.
  // Los lectores de las lecciones lo preguntan: con MP3 leen de una vez, sin MP3 leen
  // frase por frase, porque la voz del navegador corta los textos largos.
  window.__ttsHas = function(t){
    if(!manifest) return null;
    var k = cyrb53(norm(t));
    return !!manifest[k];
  };

  // Apunta un texto largo como «recién oído», para que al pedir un trozo del final
  // suene el MP3 desde ese punto y no la voz del navegador. Los lectores de las
  // lecciones lo llaman cuando el alumno pincha en la barra sin haber dado antes al play.
  window.__ttsPrime = function(t){
    t = norm(t);
    if(!t || !manifest) return false;
    var key = cyrb53(t);
    if(!manifest[key]) return false;
    recent = recent.filter(function(x){ return x.t !== t; });
    recent.unshift({t: t, k: key});
    recent.length = Math.min(recent.length, 8);
    return true;
  };

  var proto = Object.getPrototypeOf(ss);
  function nativeGet(name){ var d = Object.getOwnPropertyDescriptor(proto, name); return d && d.get ? d.get.call(ss) : false; }
  var nativeSpeak = proto.speak.bind(ss), nativeCancel = proto.cancel.bind(ss),
      nativePause = proto.pause.bind(ss), nativeResume = proto.resume.bind(ss);

  var cur = null;          // {audio, u, len, offset}
  var recent = [];         // long texts recently played from an MP3 (for "play from here" in the players)
  var cad = null;          // texto largo leído por la voz del navegador, frase a frase

  // La voz del navegador corta los textos largos a media lectura. Cuando no hay MP3,
  // el texto se parte en frases y se leen una detrás de otra: el que llamó a speak()
  // sigue recibiendo un solo start y un solo end, como si fuera una sola lectura.
  function trozos(t){
    var out = [], re = /[^.!?\u2026]+[.!?\u2026]*\s*/g, m;
    while((m = re.exec(t))){
      var s = m[0];
      if(out.length && (out[out.length - 1].length + s.length) < 170) out[out.length - 1] += s;
      else out.push(s);
    }
    out = out.filter(function(s){ return s.trim(); });
    return out;
  }

  function encadena(u, t){
    var partes = trozos(t);
    if(partes.length < 2) return false;
    var c = {u: u, i: 0, partes: partes, vivo: true, leido: 0};
    cad = c;
    (function siguiente(){
      if(!c.vivo || cad !== c) return;
      if(c.i >= c.partes.length){ cad = null; fire(u, "end", {charIndex: t.length, elapsedTime: 0}); return; }
      var trozo = c.partes[c.i++];
      var v = new SpeechSynthesisUtterance(trozo);
      v.lang = u.lang; v.rate = u.rate; v.pitch = u.pitch; v.volume = u.volume;
      if(u.voice) v.voice = u.voice;
      if(c.i === 1) v.onstart = function(){ fire(u, "start", {charIndex: 0}); };
      else fire(u, "boundary", {charIndex: c.leido, name: "word"});
      v.onend = function(){ c.leido += trozo.length; siguiente(); };
      v.onerror = function(){ c.leido += trozo.length; siguiente(); };
      nativeSpeak(v);
    })();
    return true;
  }

  function fire(u, type, extra){
    try{
      var ev = new Event(type);
      if(extra) for(var k in extra) Object.defineProperty(ev, k, {value: extra[k]});
      u.dispatchEvent(ev);
    }catch(e){
      try{ var h = u["on" + type]; if(h) h.call(u, extra || {}); }catch(e2){}
    }
  }
  function finish(type){
    if(!cur) return;
    var c = cur; cur = null;
    try{ c.audio.pause(); }catch(e){}
    fire(c.u, type || "end", {charIndex: c.len, elapsedTime: 0});
  }

  function play(u, key, fullLen, startFrac){
    var a = new Audio(BASE + key + ".mp3");
    a.preload = "auto";
    var rate = u.rate || 1;
    a.playbackRate = Math.max(0.5, Math.min(2, rate / 0.9));
    a.volume = (u.volume == null ? 1 : u.volume);
    var c = {audio: a, u: u, key: key, len: norm(u.text).length, paused: false};
    cur = c;
    var started = false;
    a.addEventListener("loadedmetadata", function(){
      if(startFrac > 0 && isFinite(a.duration)) a.currentTime = a.duration * startFrac;
    });
    a.addEventListener("playing", function(){ if(!started && cur === c){ started = true; fire(u, "start", {charIndex: 0}); } });
    a.addEventListener("timeupdate", function(){
      if(cur !== c || !isFinite(a.duration) || !a.duration) return;
      var frac = a.currentTime / a.duration;
      var within = startFrac > 0 ? (frac - startFrac) / (1 - startFrac) : frac;
      fire(u, "boundary", {charIndex: Math.max(0, Math.round(within * c.len)), name: "word"});
    });
    a.addEventListener("ended", function(){ if(cur === c) finish("end"); });
    a.addEventListener("error", function(){
      if(cur !== c) return;
      cur = null; nativeSpeak(u);             // missing file: fall back to the device voice
    });
    var p = a.play();
    if(p && p.catch) p.catch(function(){ if(cur === c){ cur = null; nativeSpeak(u); } });
  }

  // the talking portrait (assets/persona.js) analyses this element to move the mouth
  window.__ttsAudio = function(){ return cur ? cur.audio : null; };

  // real progress of the MP3 being played, for the lesson players (progress bar and duration)
  window.__ttsNow = function(){
    if(!cur || !isFinite(cur.audio.duration) || !cur.audio.duration) return null;
    return {key: cur.key, frac: cur.audio.currentTime / cur.audio.duration, dur: cur.audio.duration / (cur.audio.playbackRate || 1)};
  };

  ss.speak = function(u){
    var t = norm(u && u.text);
    if(u && t && /&[#a-zA-Z0-9]+;|[\u2460-\u24ff]|<\/?[a-zA-Z][^>]*>/.test(u.text)){ try{ u.text = t; }catch(e){} }   // the device voice should not read "&nbsp;" either
    if(!t){ return nativeSpeak(u); }
    if(!manifest){ return encadena(u, t) ? undefined : nativeSpeak(u); }
    if(cur) finish("end");
    if(cad){ cad.vivo = false; cad = null; }
    var key = cyrb53(t);
    if(manifest[key]){
      if(t.length > 120){ recent = recent.filter(function(x){ return x.t !== t; }); recent.unshift({t: t, k: key}); recent.length = Math.min(recent.length, 8); }
      return play(u, key, t.length, 0);
    }
    // a player started "from here": the text is the end of a long text that has an MP3
    for(var i = 0; i < recent.length; i++){
      var full = recent[i].t;
      if(full.length > t.length && full.slice(-t.length) === t){
        return play(u, recent[i].k, full.length, (full.length - t.length) / full.length);
      }
    }
    return encadena(u, t) ? undefined : nativeSpeak(u);
  };
  ss.cancel = function(){ if(cur) finish("end"); if(cad){ cad.vivo = false; cad = null; } nativeCancel(); };
  ss.pause = function(){ if(cur){ cur.paused = true; try{ cur.audio.pause(); }catch(e){} fire(cur.u, "pause"); } else nativePause(); };
  ss.resume = function(){ if(cur){ cur.paused = false; try{ cur.audio.play(); }catch(e){} fire(cur.u, "resume"); } else nativeResume(); };
  try{
    Object.defineProperty(ss, "speaking", {configurable: true, get: function(){ return cur ? true : nativeGet("speaking"); }});
    Object.defineProperty(ss, "paused", {configurable: true, get: function(){ return cur ? !!cur.paused : nativeGet("paused"); }});
    Object.defineProperty(ss, "pending", {configurable: true, get: function(){ return cur ? false : nativeGet("pending"); }});
  }catch(e){}
})();
