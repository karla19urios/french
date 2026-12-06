# -*- coding: utf-8 -*-
"""Genera una copia estática de la página de venta por idioma.

No usa expresiones regulares para reemplazar el contenido: localiza la
etiqueta de apertura, cuenta aperturas y cierres del mismo nombre y se
detiene en el cierre que le corresponde. Así un elemento traducible que
contenga otros del mismo tipo no rompe nada.
"""
import json, os, re, sys

VACIAS = {"area","base","br","col","embed","hr","img","input","link",
          "meta","param","source","track","wbr"}

IDIOMAS  = ["es","en","fr","de","ko","zh"]
HREFLANG = {"es":"es","en":"en","fr":"fr","de":"de","ko":"ko","zh":"zh-Hans"}
OGLOCALE = {"es":"es_ES","en":"en_US","fr":"fr_FR","de":"de_DE","ko":"ko_KR","zh":"zh_CN"}
HTMLLANG = {"es":"es","en":"en","fr":"fr","de":"de","ko":"ko","zh":"zh-Hans"}
BASE = "https://nordellefr.com"


def fin_apertura(s, i):
    """Devuelve la posición justo después del '>' que cierra la apertura en i,
    saltando los '>' que vivan dentro de un valor entrecomillado."""
    j, comilla = i, None
    while j < len(s):
        c = s[j]
        if comilla:
            if c == comilla: comilla = None
        elif c in "\"'":
            comilla = c
        elif c == ">":
            return j + 1
        j += 1
    raise ValueError("apertura sin cerrar")


def cierre(s, nombre, desde):
    """Posición del '</nombre>' que corresponde, contando anidamientos."""
    ab = re.compile(r"<" + re.escape(nombre) + r"(?=[\s/>])", re.I)
    ce = re.compile(r"</" + re.escape(nombre) + r"\s*>", re.I)
    prof, i = 1, desde
    while True:
        ma, mc = ab.search(s, i), ce.search(s, i)
        if not mc: raise ValueError(f"<{nombre}> sin cierre")
        if ma and ma.start() < mc.start():
            prof += 1; i = ma.end(); continue
        prof -= 1
        if prof == 0: return mc.start(), mc.end()
        i = mc.end()


def traduce(s, dic):
    """Aplica data-t y data-ta igual que lo hace apply() en el navegador."""
    puesto = saltado = 0
    pos = 0
    while True:
        m = re.compile(r'<([a-zA-Z][-\w]*)([^>]*?)\sdata-t="([a-z0-9_]+)"').search(s, pos)
        if not m: break
        nombre, clave = m.group(1), m.group(3)
        assert nombre.lower() not in VACIAS, f"{nombre} no puede tener contenido"
        ini = fin_apertura(s, m.start())
        c0, c1 = cierre(s, nombre, ini)
        if clave in dic:
            s = s[:ini] + dic[clave] + s[c0:]
            pos = ini + len(dic[clave])
            puesto += 1
        else:
            pos = c0; saltado += 1
    # data-ta="atributo:clave"
    def ta(m):
        attr, clave = m.group(2).split(":", 1)
        if clave not in dic: return m.group(0)
        entero = m.group(0)
        otro = re.sub(r'\s' + re.escape(attr) + r'="[^"]*"', '', entero)
        return otro[:-1] + f' {attr}="{dic[clave]}">' if otro.endswith('>') else otro
    s = re.sub(r'<([a-zA-Z][-\w]*)[^>]*?\sdata-ta="([^"]+)"[^>]*>', ta, s)
    return s, puesto, saltado


def cabecera(lang, dic):
    desc = (dic["claim"] + " " + dic["by"]).replace('"', "&quot;")
    alt = "\n".join(
        f'<link rel="alternate" hreflang="{HREFLANG[o]}" href="{BASE}/{o}/">'
        for o in IDIOMAS)
    return (
f'<title data-t="title">{dic["title"]}</title>\n'
f'<meta name="description" content="{desc}">\n'
f'<link rel="canonical" href="{BASE}/{lang}/">\n'
f'{alt}\n'
f'<link rel="alternate" hreflang="x-default" href="{BASE}/">\n'
f'<meta property="og:type" content="website">\n'
f'<meta property="og:site_name" content="Nordelle">\n'
f'<meta property="og:locale" content="{OGLOCALE[lang]}">\n'
f'<meta property="og:url" content="{BASE}/{lang}/">\n'
f'<meta property="og:title" content="{dic["title"]}">\n'
f'<meta property="og:description" content="{desc}">\n'
f'<meta property="og:image" content="{BASE}/nordelle.png">\n'
f'<meta name="twitter:card" content="summary_large_image">\n'
'<script type="application/ld+json">'
+ json.dumps({
    "@context":"https://schema.org","@type":"EducationalOrganization",
    "name":"Nordelle","alternateName":dic["title"],
    "url":f"{BASE}/{lang}/","logo":f"{BASE}/nordelle.png",
    "image":f"{BASE}/karla.jpg","slogan":"Où le savoir appelle",
    "description":dic["claim"]+" "+dic["by"],
    "founder":{"@type":"Person","name":"Karla Uriostegui","jobTitle":"French tutor"},
    "inLanguage":HREFLANG[lang],
    "knowsLanguage":["fr","es","en","de"]}, ensure_ascii=False)
+ '</script>\n')


def navega(s):
    """El selector cambia de dirección en lugar de traducir en caliente.
    Idempotente: si ya está puesto, no toca nada."""
    nuevo = "sel.addEventListener('change',function(){ location.href='/'+sel.value+'/'; });"
    viejo = "sel.addEventListener('change',function(){ apply(sel.value); });"
    if s.count(nuevo) == 1:
        return s
    assert s.count(viejo) == 1, "no encuentro el oyente del selector"
    return s.replace(viejo, nuevo)


def main():
    origen = open("index.html", encoding="utf-8").read()
    I18N = json.loads(re.search(r"var I18N=(\{.*?\});\n", origen, re.S).group(1))

    for lang in IDIOMAS:
        s = origen
        dic = I18N[lang]

        # 1. cabecera propia del idioma
        i = s.index('<title data-t="title">')
        j = s.index("</head>", i)
        s = s[:i] + cabecera(lang, dic) + s[j:]

        # 2. el atributo lang del documento
        s = s.replace('<html lang="en">', f'<html lang="{HTMLLANG[lang]}">', 1)

        # 3. el texto, ya traducido en el fichero
        s, puesto, saltado = traduce(s, dic)

        # 4. las imágenes viven en la raíz, la página en /xx/
        for img in ("karla.jpg", "nordelle.png", "nordelle-light.png"):
            s = s.replace(f'src="{img}"', f'src="/{img}"')

        # 5. sin detección: esta dirección es este idioma
        assert s.count("apply(pickDefault());") == 1
        s = s.replace("apply(pickDefault());", f"apply({lang!r});")

        # 6. el selector cambia de dirección, no de texto
        s = navega(s)

        os.makedirs(lang, exist_ok=True)
        open(f"{lang}/index.html", "w", encoding="utf-8").write(s)
        print(f"  /{lang}/  {len(s):>7} bytes · {puesto} textos puestos, {saltado} sin traducción")

    # la raíz: x-default, con las alternativas declaradas y el selector que navega
    s = origen
    alt = "\n".join(f'<link rel="alternate" hreflang="{HREFLANG[o]}" href="{BASE}/{o}/">'
                    for o in IDIOMAS)
    alt += f'\n<link rel="alternate" hreflang="x-default" href="{BASE}/">'
    canon = '<link rel="canonical" href="https://nordellefr.com/">'
    i = s.index(canon) + len(canon)
    j = s.index('<meta property="og:type"', i)   # las alternativas viven entre los dos
    s = s[:i] + "\n" + alt + "\n" + s[j:]
    s = navega(s)
    open("index.html", "w", encoding="utf-8").write(s)
    print("  /        raíz con hreflang y selector que navega")


if __name__ == "__main__":
    main()
