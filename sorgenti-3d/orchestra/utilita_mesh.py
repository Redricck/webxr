# Funzioni di base per modellare i musicisti con Blender (si usano dagli script di questa cartella).
# Coordinate di Blender: Z in alto, il musicista guarda verso -Y, la SUA sinistra e' +X.
# Tutto il colore sta nei vertici (nessuna texture): leggero per il Pico 4.
import bpy, bmesh, math
from mathutils import Vector, Matrix

V = lambda *a: Vector(a)


def lineare(esa):
    """Da colore esadecimale (sRGB) a RGBA lineare, come lo vuole glTF."""
    def c(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (c(esa >> 16 & 255), c(esa >> 8 & 255), c(esa & 255), 1.0)


def mescola(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] * (1 - t) + b[i] * t for i in range(4))


class Parte:
    """Raccoglie facce colorate; alla fine diventa UN oggetto (con al massimo due materiali: opaco e lucido)."""

    def __init__(self):
        self.v, self.f, self.col, self.mat = [], [], [], []

    def aggiungi(self, punti, facce, colore, lucido=False):
        """colore: RGBA oppure funzione(punto, indice_faccia) -> RGBA."""
        base = len(self.v)
        self.v += [Vector(p) for p in punti]
        for n, fc in enumerate(facce):
            self.f.append([base + i for i in fc])
            self.col.append([colore(Vector(punti[i]), n) if callable(colore) else colore for i in fc])
            self.mat.append(1 if lucido else 0)

    def anelli(self, anelli, colore, lucido=False, tappi=(True, True)):
        """Superficie tesa tra anelli di punti (tutti con lo stesso numero di punti)."""
        n = len(anelli[0])
        punti = [p for a in anelli for p in a]
        facce = []
        for k in range(len(anelli) - 1):
            for i in range(n):
                j = (i + 1) % n
                facce.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i])
        if tappi[0]:
            facce.append(list(range(n))[::-1])
        if tappi[1]:
            facce.append([(len(anelli) - 1) * n + i for i in range(n)])
        self.aggiungi(punti, facce, colore, lucido)

    def tubo(self, percorso, raggi, colore, lati=8, lucido=False, liscia=0, tappi=(True, True), schiaccia=1.0, asse=None):
        """Tubo lungo un percorso. raggi: un numero per punto. liscia: suddivisioni (curva morbida).
        schiaccia: rapporto tra i due raggi della sezione; asse: direzione del primo raggio."""
        pts = [Vector(p) for p in percorso]
        rr = list(raggi) if isinstance(raggi, (list, tuple)) else [raggi] * len(pts)
        if liscia:
            pts, rr = catmull(pts, rr, liscia)
        anelli, su = [], None
        for k, p in enumerate(pts):
            t = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
            rif = Vector(asse) if asse is not None else (su if su is not None else (V(1, 0, 0) if abs(t.x) < 0.9 else V(0, 0, 1)))
            a = (rif - t * rif.dot(t)).normalized()
            b = t.cross(a)
            su = a
            anelli.append([p + a * math.cos(2 * math.pi * i / lati) * rr[k] + b * math.sin(2 * math.pi * i / lati) * rr[k] * schiaccia
                           for i in range(lati)])
        self.anelli(anelli, colore, lucido, tappi)

    def ellissoide(self, centro, raggi, colore, seg=10, anelli=7, lucido=False, matrice=None):
        m = matrice or Matrix.Identity(3)
        c = Vector(centro)
        righe = []
        for k in range(anelli + 1):
            fi = -math.pi / 2 + math.pi * k / anelli
            cf = max(math.cos(fi), 0.02)
            righe.append([c + m @ V(raggi[0] * cf * math.cos(2 * math.pi * i / seg),
                                    raggi[1] * cf * math.sin(2 * math.pi * i / seg),
                                    raggi[2] * math.sin(fi)) for i in range(seg)])
        self.anelli(righe, colore, lucido)

    def scatola(self, centro, dim, colore, matrice=None, lucido=False):
        m = matrice or Matrix.Identity(3)
        c = Vector(centro)
        h = [d / 2 for d in dim]
        pts = [c + m @ V(sx * h[0], sy * h[1], sz * h[2]) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
        facce = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]
        self.aggiungi(pts, facce, colore, lucido)

    def trasforma(self, matrice4, da=0):
        for i in range(da, len(self.v)):
            self.v[i] = matrice4 @ self.v[i]

    def oggetto(self, nome, materiali, origine=(0, 0, 0), genitore=None, collezione=None):
        o0 = Vector(origine)
        me = bpy.data.meshes.new(nome)
        me.from_pydata([tuple(p - o0) for p in self.v], [], self.f)
        for m in materiali:
            me.materials.append(m)
        attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        i = 0
        for n, poli in enumerate(me.polygons):
            poli.material_index = self.mat[n]
            poli.use_smooth = True
            for c in self.col[n]:
                attr.data[i].color = c
                i += 1
        me.color_attributes.active_color = attr
        # Normali tutte verso l'esterno, spigoli vivi dove l'angolo e' forte
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        me.set_sharp_from_angle(angle=math.radians(50))
        # Gli slot materiale non usati si tolgono (ognuno costerebbe un disegno in piu')
        if not any(self.mat):
            me.materials.pop(index=1)
        ob = bpy.data.objects.new(nome, me)
        (collezione or bpy.context.scene.collection).objects.link(ob)
        if genitore:
            ob.parent = genitore
            ob.location = o0 - origine_mondo(genitore)
        else:
            ob.location = o0
        ob['origine'] = tuple(o0)
        return ob


def origine_mondo(ob):
    return Vector(ob.get('origine', (0, 0, 0)))


def catmull(pts, rr, n):
    """Curva morbida (Catmull-Rom) passante per i punti; interpola anche i raggi."""
    out, r2 = [], []
    for k in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, len(pts) - 1)]
        for s in range(n):
            t = s / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
            r2.append(rr[k] * (1 - t) + rr[k + 1] * t)
    out.append(pts[-1]); r2.append(rr[-1])
    return out, r2


def interpola(tabella, x):
    """Valore da una tabella [(x, y1, y2, ...)] con curva morbida."""
    n = len(tabella)
    k = 0
    while k < n - 2 and x > tabella[k + 1][0]:
        k += 1
    p0, p1, p2, p3 = tabella[max(k - 1, 0)], tabella[k], tabella[k + 1], tabella[min(k + 2, n - 1)]
    t = max(0.0, min(1.0, (x - p1[0]) / (p2[0] - p1[0])))
    out = []
    for j in range(1, len(p1)):
        m1 = (p2[j] - p0[j]) * 0.5; m2 = (p3[j] - p1[j]) * 0.5
        t2, t3 = t * t, t * t * t
        out.append((2 * t3 - 3 * t2 + 1) * p1[j] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[j] + (t3 - t2) * m2)
    return out


def materiale(nome, ruvidezza, metallo=0.0):
    """Materiale unico che prende il colore dai vertici."""
    m = bpy.data.materials.get(nome) or bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    attr = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None) or nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Col'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = ruvidezza
    bsdf.inputs['Metallic'].default_value = metallo
    return m


def per_three(p):
    """Un punto/vettore di Blender nelle coordinate di three.js (glTF): x, z, -y."""
    return [round(p[0], 5), round(p[2], 5), round(-p[1], 5)]
