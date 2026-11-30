"""Clona la voz de Karla en ElevenLabs y la prueba en los seis idiomas de la asistente.

Para qué: las respuestas de la asistente se escriben en el momento, así que no pueden salir
del manifiesto de MP3 del sitio — hay que sintetizarlas en vivo. El Worker (ia-proxy/) ya
sabe pedirlas a ElevenLabs; sólo le falta saber qué voz.

Un clon, todos los idiomas: eleven_multilingual_v2 habla 29, entre ellos fr, es, en, de, zh
y ko. No se clona una voz por idioma — se clona la persona, y el modelo pone la lengua.

Hace falta, antes:
  1. una cuenta de ElevenLabs con plan Starter o superior (el gratuito no clona voces)
  2. la clave, en ~/.config/elevenlabs.env, que NO se escribe nunca en pantalla:
         printf 'ELEVENLABS_KEY=tu_clave\n' > ~/.config/elevenlabs.env
         chmod 600 ~/.config/elevenlabs.env

Uso:
    python3 -I tts-build/clona_voz.py --revisa              # clave, plan y créditos. No sube nada
    python3 -I tts-build/clona_voz.py --crea                # sube las muestras y crea el clon
    python3 -I tts-build/clona_voz.py --crea --con-idiomas  # añade un minuto de es y de en
    python3 -I tts-build/clona_voz.py --prueba              # una frase en cada idioma

--crea manda sus grabaciones a un servicio externo. No lo corras sin que ella lo pida.
"""
import json, os, sys, tempfile, uuid, wave, urllib.request, urllib.error

API = "https://api.elevenlabs.io/v1"
MODELO = "eleven_multilingual_v2"
FORMATO = "mp3_44100_64"
AQUI = os.path.dirname(os.path.abspath(__file__))
VOZ = os.path.join(AQUI, "voz")
ESTADO = os.path.join(VOZ, "eleven_voice.json")
NOMBRE = "Karla"

# La muestra francesa que prepara_voz.py dejó lista: lectura seguida, preguntas y acogida
# en un solo archivo de 77 s. Es justo lo que pide un clon instantáneo — un par de minutos
# de voz limpia y variada. Más audio no lo mejora; audio peor sí lo empeora.
BASE = ["MUESTRA_fr.wav"]
EXTRA = [("espanol.wav", 60), ("ingles.wav", 60)]   # recortados a sus primeros N segundos

PRUEBAS = [
    ("fr", "Bonjour ! Regarde bien la phrase : il manque la préposition qui situe une chose entre deux repères."),
    ("es", "Hola. Fíjate en la frase: falta la preposición que sitúa algo entre dos puntos."),
    ("en", "Hello. Look closely at the sentence: the preposition that places something between two points is missing."),
    ("de", "Hallo! Schau dir den Satz genau an: Es fehlt die Präposition, die etwas zwischen zwei Punkten verortet."),
    ("zh", "你好。请仔细看这个句子：缺少了表示位于两者之间的介词。"),
    ("ko", "안녕하세요. 문장을 잘 보세요. 두 지점 사이를 나타내는 전치사가 빠져 있어요."),
]


def clave():
    f = os.path.expanduser("~/.config/elevenlabs.env")
    if not os.path.exists(f):
        sys.exit("falta ~/.config/elevenlabs.env — mira la cabecera de este script")
    c = {}
    for line in open(f, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            c[k.strip()] = v.strip()
    if not c.get("ELEVENLABS_KEY"):
        sys.exit("falta ELEVENLABS_KEY en ~/.config/elevenlabs.env")
    return c


def pide(c, metodo, ruta, cuerpo=None, tipo=None, crudo=False, opcional=False):
    """opcional: una comprobación que no vale la pena abortar si la clave no la permite."""
    cab = {"xi-api-key": c["ELEVENLABS_KEY"], "User-Agent": "course-site-tts"}
    if tipo:
        cab["Content-Type"] = tipo
    req = urllib.request.Request(API + ruta, data=cuerpo, method=metodo, headers=cab)
    try:
        r = urllib.request.urlopen(req, timeout=300)
    except urllib.error.HTTPError as e:
        detalle = e.read().decode("utf-8", "ignore")[:600]
        if opcional:
            return None
        # el error más probable, y el que más cuesta de adivinar: un permiso que falta
        falta = ""
        try:
            d = json.loads(detalle).get("detail", {})
            if d.get("status") == "missing_permissions":
                falta = ("\nA la clave le falta un permiso. En elevenlabs.io -> tu icono ->\n"
                         "API Keys -> la clave -> edítala y dale acceso. Dice cuál:\n  "
                         + str(d.get("message", "")))
        except Exception:
            pass
        sys.exit(f"ElevenLabs HTTP {e.code} en {metodo} {ruta}\n{detalle}{falta}")
    return r.read() if crudo else json.load(r)


def multipart(campos, archivos):
    """campos: [(nombre, valor)]   archivos: [(nombre, fichero, bytes)]"""
    b = uuid.uuid4().hex
    trozos = []
    for k, v in campos:
        trozos.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    for k, nombre, datos in archivos:
        trozos.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{nombre}"\r\n'
                      f'Content-Type: audio/wav\r\n\r\n'.encode())
        trozos.append(datos)
        trozos.append(b"\r\n")
    trozos.append(f"--{b}--\r\n".encode())
    return f"multipart/form-data; boundary={b}", b"".join(trozos)


def recorta(path, segundos):
    """Los primeros N segundos de un WAV, sin tocar el original."""
    with wave.open(path, "rb") as w:
        n = min(w.getnframes(), int(w.getframerate() * segundos))
        marcos = w.readframes(n)
        pars = w.getparams()
    salida = os.path.join(tempfile.mkdtemp(prefix="voz-"), os.path.basename(path))
    with wave.open(salida, "wb") as o:
        o.setnchannels(pars.nchannels); o.setsampwidth(pars.sampwidth)
        o.setframerate(pars.framerate); o.writeframes(marcos)
    return salida


def duracion(path):
    with wave.open(path, "rb") as w:
        return w.getnframes() / float(w.getframerate())


def revisa(c):
    s = pide(c, "GET", "/user/subscription")
    usados, tope = s.get("character_count", 0), s.get("character_limit", 0)
    print(f"plan: {s.get('tier', '?')}")
    print(f"créditos: {usados:,} usados de {tope:,}  ({max(0, tope - usados):,} libres)")
    ms = pide(c, "GET", "/models", opcional=True)   # necesita models_read; no es imprescindible
    if ms is None:
        print(f"modelo {MODELO}: sin comprobar (la clave no tiene models_read)")
    else:
        hay = [m["model_id"] for m in ms if m.get("can_do_text_to_speech")]
        print(f"modelo {MODELO}: {'disponible' if MODELO in hay else 'NO disponible'}")
    v = os.path.join(VOZ, BASE[0])
    print(f"muestra: {BASE[0]}  {duracion(v):.0f}s" if os.path.exists(v) else f"FALTA {v}")
    if os.path.exists(ESTADO):
        print("voz ya creada:", json.load(open(ESTADO))["voice_id"])


def crea(c, con_idiomas):
    rutas = [os.path.join(VOZ, n) for n in BASE]
    if con_idiomas:
        rutas += [recorta(os.path.join(VOZ, n), s) for n, s in EXTRA]
    for p in rutas:
        if not os.path.exists(p):
            sys.exit("falta " + p)
    archivos, total = [], 0
    for p in rutas:
        datos = open(p, "rb").read()
        total += len(datos)
        archivos.append(("files", os.path.basename(p), datos))
        print(f"  {os.path.basename(p):18} {duracion(p):5.0f}s  {len(datos)/1e6:5.1f} MB")
    print(f"subiendo {len(archivos)} archivos, {total/1e6:.1f} MB…")
    tipo, cuerpo = multipart(
        [("name", NOMBRE),
         ("description", "Voix de la professeure du cours — réponses de l'assistante"),
         ("labels", json.dumps({"language": "fr", "gender": "female"}))],
        archivos)
    r = pide(c, "POST", "/voices/add", cuerpo, tipo)
    os.makedirs(VOZ, exist_ok=True)
    json.dump(r, open(ESTADO, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("\nvoice_id:", r["voice_id"])
    print("guardado en", ESTADO)
    print("\nPon estas dos en el Worker (Cloudflare -> french-ia -> Settings -> Variables):")
    print("  ELEVENLABS_KEY    (la de ~/.config/elevenlabs.env)")
    print("  ELEVENLABS_VOICE  " + r["voice_id"])


def prueba(c):
    if not os.path.exists(ESTADO):
        sys.exit("todavía no hay voz: corre --crea")
    vid = json.load(open(ESTADO))["voice_id"]
    salida = os.path.join(VOZ, "prueba")
    os.makedirs(salida, exist_ok=True)
    for code, texto in PRUEBAS:
        cuerpo = json.dumps({
            "text": texto,
            "model_id": MODELO,
            "voice_settings": {"stability": 0.5, "similarity_boost": 0.8,
                               "style": 0, "use_speaker_boost": True, "speed": 0.97},
        }).encode("utf-8")
        mp3 = pide(c, "POST", f"/text-to-speech/{vid}?output_format={FORMATO}",
                   cuerpo, "application/json", crudo=True)
        p = os.path.join(salida, code + ".mp3")
        open(p, "wb").write(mp3)
        print(f"  {code}  {len(mp3)/1024:5.0f} kB  {p}")
    print("\nEscúchalos antes de seguir: el acento del alemán, del chino y del coreano")
    print("sale de tus muestras en francés, y eso sólo se juzga con el oído.")


def main():
    c = clave()
    if "--crea" in sys.argv:
        crea(c, "--con-idiomas" in sys.argv)
    elif "--prueba" in sys.argv:
        prueba(c)
    else:
        revisa(c)


if __name__ == "__main__":
    main()
