"""Quita de un .glb las blendshapes que el motor no usa, y compacta el binario.

El modelo de MetaPerson trae 66 deformaciones en la cabeza, 29 en las pestañas y 19 en
los dientes. El motor usa 34 nombres. Lo demás son megas que la alumna descarga para nada.

    python3 -I adelgaza_glb.py entrada.glb salida.glb nombre1,nombre2,... [malla=n1,n2 ...]

La lista suelta vale para todas las mallas; «malla=...» la sustituye en esa sola. Las
pestañas, por ejemplo, sólo tienen que seguir al párpado: cargar en ellas las formas de
la boca y de las cejas es un mega y medio que nadie ve.

Sin dependencias. Las deformaciones de un glTF viven todas dentro de unos pocos bloques
de binario, cada una en su tramo: borrar la referencia no borra los bytes. Por eso se
reempaqueta tramo a tramo, dándole a cada accessor su propio bloque justo.
"""
import json, struct, sys


def lee(ruta):
    with open(ruta, "rb") as f:
        magia, version, _ = struct.unpack("<4sII", f.read(12))
        if magia != b"glTF":
            sys.exit("no es un glTF binario")
        js = bin_ = None
        while True:
            c = f.read(8)
            if len(c) < 8:
                break
            largo, tipo = struct.unpack("<I4s", c)
            d = f.read(largo)
            if tipo == b"JSON":
                js = json.loads(d.decode("utf-8"))
            elif tipo == b"BIN\x00":
                bin_ = d
        return js, (bin_ or b"")


def main():
    entrada, salida, lista = sys.argv[1], sys.argv[2], sys.argv[3]
    guardar = set(lista.split(","))
    aparte = {}
    for arg in sys.argv[4:]:
        malla, _, sub = arg.partition("=")
        aparte[malla] = set(sub.split(","))
    g, binario = lee(entrada)

    # Las mallas de este exportador no se llaman de nada: el nombre está en el nodo.
    nombre_malla = {}
    for n in g.get("nodes", []):
        if "mesh" in n:
            nombre_malla[n["mesh"]] = n.get("name", "")

    # ---- 1. tirar las dianas que no están en la lista -------------------------------
    quitadas = 0
    for mi, malla in enumerate(g.get("meshes", [])):
        nombres = (malla.get("extras") or {}).get("targetNames")
        if not nombres:
            continue
        esta = aparte.get(nombre_malla.get(mi, ""), guardar)
        quedan = [i for i, n in enumerate(nombres) if n in esta]
        quitadas += len(nombres) - len(quedan)
        malla["extras"]["targetNames"] = [nombres[i] for i in quedan]
        for pr in malla["primitives"]:
            dianas = pr.get("targets")
            if dianas:
                pr["targets"] = [dianas[i] for i in quedan]
        if "weights" in malla:
            malla["weights"] = [malla["weights"][i] for i in quedan]
    for n in g.get("nodes", []):
        if "weights" in n and "mesh" in n:
            n["weights"] = list(g["meshes"][n["mesh"]].get("weights", []))

    # ---- 2. qué accessors siguen en uso ---------------------------------------------
    vivos = set()

    def usa(i):
        if i is not None:
            vivos.add(i)

    for malla in g.get("meshes", []):
        for pr in malla["primitives"]:
            for v in pr.get("attributes", {}).values():
                usa(v)
            usa(pr.get("indices"))
            for t in pr.get("targets", []) or []:
                for v in t.values():
                    usa(v)
    for s in g.get("skins", []):
        usa(s.get("inverseBindMatrices"))
    for a in g.get("animations", []):
        for m in a.get("samplers", []):
            usa(m.get("input")); usa(m.get("output"))

    # ---- 3. qué bufferViews siguen en uso -------------------------------------------
    acc = g.get("accessors", [])
    bvs = g.get("bufferViews", [])
    bv_vivos = set()
    for i in sorted(vivos):
        a = acc[i]
        if "bufferView" in a:
            bv_vivos.add(a["bufferView"])
        sp = a.get("sparse")
        if sp:
            bv_vivos.add(sp["indices"]["bufferView"])
            bv_vivos.add(sp["values"]["bufferView"])
    for im in g.get("images", []):
        if "bufferView" in im:
            bv_vivos.add(im["bufferView"])

    antes_bytes = sum(v.get("byteLength", 0) for v in bvs)
    despues_bytes = sum(bvs[i].get("byteLength", 0) for i in bv_vivos)

    # ---- 4. recomponer el binario ----------------------------------------------------
    TAM = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    NUM = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}

    trozos, desplaz, nuevos_bv = [], 0, []

    def mete(datos, plantilla):
        """Mete un tramo de bytes en el binario nuevo y devuelve su bufferView."""
        nonlocal desplaz
        trozos.append(datos)
        relleno = (-len(datos)) % 4
        if relleno:
            trozos.append(b"\x00" * relleno)
        nv = {"buffer": 0, "byteOffset": desplaz, "byteLength": len(datos)}
        if "target" in plantilla:
            nv["target"] = plantilla["target"]
        nuevos_bv.append(nv)
        desplaz += len(datos) + relleno
        return len(nuevos_bv) - 1

    # Los bufferViews entrelazados (byteStride) y los de las imágenes se copian enteros:
    # ahí los datos de varios accessors van trenzados y no se pueden separar sin rehacer
    # la malla. Todo lo demás se corta a medida.
    enteros = {}

    def entero(i):
        if i not in enteros:
            v = bvs[i]
            ini_ = v.get("byteOffset", 0)
            enteros[i] = mete(binario[ini_:ini_ + v["byteLength"]], v)
        return enteros[i]

    for im in g.get("images", []):
        if "bufferView" in im:
            im["bufferView"] = entero(im["bufferView"])

    mapa_acc, nuevos_acc = {}, []
    for i, a in enumerate(acc):
        if i not in vivos:
            continue
        na = dict(a)
        if "sparse" in na or "bufferView" not in na:
            if "sparse" in na:
                sp = json.loads(json.dumps(na["sparse"]))
                sp["indices"]["bufferView"] = entero(sp["indices"]["bufferView"])
                sp["values"]["bufferView"] = entero(sp["values"]["bufferView"])
                na["sparse"] = sp
            if "bufferView" in na:
                na["bufferView"] = entero(na["bufferView"])
        else:
            v = bvs[na["bufferView"]]
            paso = v.get("byteStride")
            ancho = TAM[na["componentType"]] * NUM[na["type"]]
            if paso and paso != ancho:
                na["bufferView"] = entero(na["bufferView"])
            else:
                arranque = v.get("byteOffset", 0) + na.get("byteOffset", 0)
                na["bufferView"] = mete(binario[arranque:arranque + na["count"] * ancho], v)
                na.pop("byteOffset", None)
        nuevos_acc.append(na)
        mapa_acc[i] = len(nuevos_acc) - 1

    def remap(i):
        return mapa_acc[i]

    for malla in g.get("meshes", []):
        for pr in malla["primitives"]:
            pr["attributes"] = {k: remap(v) for k, v in pr.get("attributes", {}).items()}
            if "indices" in pr:
                pr["indices"] = remap(pr["indices"])
            if pr.get("targets"):
                pr["targets"] = [{k: remap(v) for k, v in t.items()} for t in pr["targets"]]
    for s_ in g.get("skins", []):
        if "inverseBindMatrices" in s_:
            s_["inverseBindMatrices"] = remap(s_["inverseBindMatrices"])
    for a in g.get("animations", []):
        for m in a.get("samplers", []):
            m["input"] = remap(m["input"]); m["output"] = remap(m["output"])

    g["accessors"] = nuevos_acc
    g["bufferViews"] = nuevos_bv
    nuevo_bin = b"".join(trozos)
    g["buffers"] = [{"byteLength": len(nuevo_bin)}]
    despues_bytes = len(nuevo_bin)

    # ---- 5. escribir ------------------------------------------------------------------
    js = json.dumps(g, separators=(",", ":")).encode("utf-8")
    js += b" " * ((-len(js)) % 4)
    nuevo_bin += b"\x00" * ((-len(nuevo_bin)) % 4)
    total = 12 + 8 + len(js) + 8 + len(nuevo_bin)
    with open(salida, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(js), b"JSON")); f.write(js)
        f.write(struct.pack("<I4s", len(nuevo_bin), b"BIN\x00")); f.write(nuevo_bin)

    print("dianas quitadas: %d" % quitadas)
    print("bufferViews: %d -> %d" % (len(bvs), len(nuevos_bv)))
    print("accessors:   %d -> %d" % (len(acc), len(nuevos_acc)))
    print("datos:       %.2f MB -> %.2f MB" % (antes_bytes / 1e6, despues_bytes / 1e6))


if __name__ == "__main__":
    main()
