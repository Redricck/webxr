# Genera in Blender (anche senza finestra: blender -b -P laboratorio_blender.py -- <cartella di uscita>) i modelli del laboratorio
# per le lezioni di scienze: banco.glb, tubo.glb, vaschetta.glb, laboratorio-arredi.glb. Misure in metri, GLB leggeri.
# Le coordinate si scrivono gia' nel sistema di three.js (x destra, y su, z verso lo studente): vedi P().
# Riferimenti di misura: provetta 16x150 mm, becher da 100 mL 48x70 mm, beuta da 250 mL base 85 mm, altezza 140 mm,
# bunsen alto circa 16 cm, piano del banco in resina epossidica nera (banchi da laboratorio).
import bpy, bmesh, math, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.getcwd()

def P(x, y, z):
    """Punto three.js (x, y su, z verso lo studente) -> coordinate di Blender (Z su, Y in avanti)."""
    return Vector((x, -z, y))

_mat = {}

def pulisci():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mat.clear()

def materiale(nome, colore, rough=0.5, metal=0.0, alpha=1.0):
    if nome in _mat: return _mat[nome]
    m = bpy.data.materials.new(nome); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colore, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
        try: m.blend_method = 'BLEND'
        except Exception: pass
    _mat[nome] = m; return m

def hexc(h):
    return tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))

def M(nome, h, rough=0.5, metal=0.0, alpha=1.0):
    # i colori sono sRGB: Blender li vuole lineari
    lin = tuple((c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in hexc(h))
    return materiale(nome, lin, rough, metal, alpha)

VETRO = lambda: M('vetro', 0xdcecf4, 0.05, 0.0, 0.30)

def oggetto(nome, bm, mat, pos=(0, 0, 0), liscio=True):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob)
    ob.location = P(*pos) if not isinstance(pos, Vector) else pos
    me.materials.append(mat)
    if liscio:
        for p in me.polygons: p.use_smooth = True
    return ob

def tornio(nome, profilo, mat, pos=(0, 0, 0), seg=28, chiuso=False, liscio=True):
    """Solido di rotazione attorno all'asse y (su). profilo = [(raggio, y), ...] dal basso in alto (in coordinate three)."""
    bm = bmesh.new(); anelli = []
    for r, y in profilo:
        anelli.append([bm.verts.new(P(r * math.cos(2 * math.pi * i / seg), y, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)])
    for a in range(len(anelli) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            try: bm.faces.new((anelli[a][i], anelli[a][j], anelli[a + 1][j], anelli[a + 1][i]))
            except ValueError: pass
    if chiuso:
        for ring in (anelli[0], anelli[-1]):
            try: bm.faces.new(ring)
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return oggetto(nome, bm, mat, pos, liscio)

def scatola(nome, lx, ly, lz, mat, pos=(0, 0, 0), smusso=0.004):
    """Parallelepipedo con spigoli smussati; pos = centro (coordinate three)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * lx, v.co.y * lz, v.co.z * ly))
    ob = oggetto(nome, bm, mat, pos, liscio=False)
    if smusso:
        b = ob.modifiers.new('sm', 'BEVEL'); b.width = min(smusso, min(lx, ly, lz) * 0.45); b.segments = 2; b.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='sm')
    return ob

def cilindro(nome, r, h, mat, pos=(0, 0, 0), seg=20, asse='y'):
    """Cilindro pieno; pos = centro. asse 'y' (su), 'x' o 'z'."""
    ob = tornio(nome, [(r, -h / 2), (r, h / 2)], mat, (0, 0, 0), seg, chiuso=True, liscio=True)
    ob.location = P(*pos)
    if asse == 'x': ob.rotation_euler = (0, math.pi / 2, 0)
    if asse == 'z': ob.rotation_euler = (math.pi / 2, 0, 0)
    return ob

def parete_vetro(nome, esterno, spessore, mat, pos=(0, 0, 0), seg=28):
    """Recipiente di vetro: profilo esterno [(r,y)...] dal basso in alto, con pareti di dato spessore (profilo chiuso)."""
    interno = [(max(r - spessore, 0.0005), y + (spessore if i == 0 else 0)) for i, (r, y) in enumerate(esterno)]
    prof = esterno + list(reversed(interno)) + [esterno[0]]
    return tornio(nome, prof, mat, pos, seg)

def esporta(nome):
    # raggruppa tutto sotto un unico oggetto nullo non necessario: esporta la scena
    os.makedirs(OUT, exist_ok=True)
    f = os.path.join(OUT, nome + '.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT',
                              export_cameras=False, export_lights=False, export_image_format='NONE')
    print('ESPORTATO', f, os.path.getsize(f), 'byte', 'tris~', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, nome + '.blend'))

# ---------------------------------------------------------------------------------------------------
# Oggetti di vetreria (si usano sia nel banco sia negli arredi della stanza)
# ---------------------------------------------------------------------------------------------------
def provetta(x, y, z, colore=None, livello=0.6, h=0.15, r=0.008):
    prof = [(0.0005, 0.0), (r * 0.55, 0.0008), (r * 0.9, 0.003), (r, 0.008)] + [(r, 0.008 + (h - 0.012) * k / 4) for k in range(1, 5)] + [(r * 1.12, h - 0.001), (r * 1.1, h)]
    parete_vetro('provetta', prof, 0.0012, VETRO(), (x, y, z), 16)
    if colore is not None:
        lh = h * livello
        tornio('liquido', [(0.0005, 0.0015), (r * 0.5, 0.0025), (r * 0.83, 0.008), (r * 0.83, lh)], M('liq' + str(colore), colore, 0.1, 0, 0.75), (x, y, z), 16, chiuso=True)

def becher(x, y, z, colore=None, livello=0.55, h=0.07, r=0.024):
    prof = [(0.0005, 0), (r, 0.0), (r, h), (r * 1.06, h + 0.002)]
    parete_vetro('becher', prof, 0.0016, VETRO(), (x, y, z), 28)
    # tacche graduate: tre anelli sottili in rilievo
    for k in (0.3, 0.55, 0.8):
        tornio('tacca', [(r * 1.002, h * k - 0.0004), (r * 1.006, h * k - 0.0004), (r * 1.006, h * k + 0.0004), (r * 1.002, h * k + 0.0004)], M('tacca', 0xe9eef2, 0.4), (x, y, z), 28)
    if colore is not None:
        tornio('liquido', [(0.0005, 0.002), (r * 0.94, 0.002), (r * 0.94, h * livello)], M('liq' + str(colore), colore, 0.1, 0, 0.7), (x, y, z), 28, chiuso=True)

def beuta(x, y, z, colore=None, livello=0.3, h=0.14, r=0.042):
    prof = [(0.0005, 0), (r, 0.0), (r * 0.98, 0.012), (r * 0.6, h * 0.5), (r * 0.22, h * 0.78), (r * 0.2, h * 0.88), (r * 0.26, h * 0.9), (r * 0.26, h)]
    parete_vetro('beuta', prof, 0.0014, VETRO(), (x, y, z), 28)
    if colore is not None:
        tornio('liquido', [(0.0005, 0.002), (r * 0.94, 0.002), (r * 0.94, 0.012), (r * 0.6 * 0.95, h * 0.5 * (0.5 + livello))], M('liq' + str(colore), colore, 0.1, 0, 0.7), (x, y, z), 28, chiuso=True)

def bottiglia(x, y, z, colore=0x8a4b1a, h=0.15, r=0.03, tappo=0xf2f2f2, etichetta=True):
    prof = [(0.0005, 0), (r, 0.0), (r, h * 0.62), (r * 0.75, h * 0.74), (r * 0.3, h * 0.84), (r * 0.3, h)]
    # v2.23: bottiglie opache (prima trasparenti all'82%: venivano disegnate sopra le scritte delle lezioni davanti)
    tornio('bottiglia', prof, M('bott' + str(colore), colore, 0.25, 0, 1.0), (x, y, z), 20, chiuso=True)
    cilindro('tappo', r * 0.36, 0.022, M('tappo' + str(tappo), tappo, 0.5), (x, y + h + 0.008, z), 14)
    if etichetta:
        tornio('etichetta', [(r * 1.004, h * 0.18), (r * 1.01, h * 0.18), (r * 1.01, h * 0.5), (r * 1.004, h * 0.5)], M('etic', 0xf4f1e8, 0.8), (x, y, z), 20)

def bunsen(x, y, z):
    ac = M('acciaio', 0x9aa3ab, 0.35, 0.8)
    tornio('bunsen_base', [(0.0005, 0), (0.045, 0), (0.045, 0.008), (0.03, 0.018), (0.012, 0.028)], ac, (x, y, z), 24, chiuso=True)
    cilindro('bunsen_tubo', 0.0085, 0.13, ac, (x, y + 0.09, z), 16)
    cilindro('bunsen_anello', 0.0105, 0.022, M('ottone', 0xc99a3a, 0.4, 0.7), (x, y + 0.04, z), 16)
    cilindro('bunsen_gas', 0.005, 0.03, M('gomma', 0x33383d, 0.8), (x + 0.025, y + 0.03, z), 10, 'x')

def portaprovette(x, y, z, n=6, colori=(0x4cc3ff, 0xff7a8a, 0xffd25a, 0x7be08a, 0xb28cff, 0x4cc3ff)):
    leg = M('legno', 0xc99a5e, 0.7)
    scatola('rack_base', 0.012 + 0.03 * n, 0.012, 0.045, leg, (x, y + 0.006, z))
    scatola('rack_sup', 0.012 + 0.03 * n, 0.01, 0.045, leg, (x, y + 0.075, z))
    for i in range(n):
        tx = x + (i - (n - 1) / 2) * 0.03
        provetta(tx, y + 0.012, z, colori[i % len(colori)], 0.45 + 0.08 * (i % 3), 0.15, 0.0075)

# ---------------------------------------------------------------------------------------------------
# Cassetti del banco (v2.21): ogni cassetto e' un oggetto vuoto 'cassetto_N' (posizione = centro del frontale) con frontale,
# maniglia, vaschetta interna e qualche attrezzo dentro. In three.js (comune/banco.js) si apre e si chiude premendolo:
# scorre verso lo studente (+z). Il frontale sta 1 cm davanti al mobile (prima era sulla stessa faccia e "sfarfallava").
# ---------------------------------------------------------------------------------------------------
def cassetto(n, cx, yy, mat, mat_maniglia, attrezzi):
    zf = -0.220   # centro del frontale (il mobile finisce a z = -0.23)
    parti = []
    # vano scuro dietro il frontale: quando il cassetto e' aperto si vede un'apertura, non il fianco pieno del mobile
    parti_fisse = scatola('vano', 0.35, 0.22, 0.001, M('vano', 0x1c2126, 0.9), (cx, yy, -0.2288), 0)
    parti.append(scatola('frontale', 0.37, 0.24, 0.012, mat, (cx, yy, zf), 0.004))
    parti.append(cilindro('maniglia', 0.007, 0.16, mat_maniglia, (cx, yy + 0.08, zf + 0.016), 12, 'x'))
    # cassetto vero e proprio: fondo, fianchi e retro (pareti di 1,2 cm), profondo 45 cm, alto 17 cm (v2.22: prima 11 cm, non si capiva)
    yb, zb0, zb1, hp = yy - 0.10, zf - 0.006, zf - 0.456, 0.17
    zm = (zb0 + zb1) / 2
    bianco = M('vasc_cassetto', 0xb3bdc6, 0.6)
    parti.append(scatola('fondo', 0.34, 0.01, 0.45, bianco, (cx, yb, zm), 0))
    for sx in (-1, 1): parti.append(scatola('fianco', 0.012, hp, 0.45, bianco, (cx + sx * 0.164, yb + hp / 2, zm), 0.002))
    parti.append(scatola('retro', 0.34, hp, 0.012, bianco, (cx, yb + hp / 2, zb1), 0.002))
    if attrezzi:
        y0 = yb + 0.004
        ac = M('acciaio', 0x9aa3ab, 0.35, 0.8)
        # lente d'ingrandimento
        tornio('lente_anello', [(0.028, 0), (0.034, 0), (0.034, 0.008), (0.028, 0.008)], M('nero', 0x22262a, 0.5), (cx - 0.08, y0, zf - 0.10), 20)
        cilindro('lente_vetro', 0.029, 0.004, VETRO(), (cx - 0.08, y0 + 0.004, zf - 0.10), 20)
        scatola('lente_manico', 0.012, 0.012, 0.08, M('nero', 0x22262a, 0.5), (cx - 0.08, y0 + 0.006, zf - 0.17), 0.003)
        # spatola d'acciaio, termometro, pinzette
        scatola('spatola', 0.012, 0.003, 0.15, ac, (cx + 0.02, y0 + 0.002, zf - 0.13), 0.001)
        cilindro('termometro', 0.0035, 0.16, VETRO(), (cx + 0.07, y0 + 0.004, zf - 0.16), 10, 'z')
        cilindro('termometro_bulbo', 0.0045, 0.012, M('rosso', 0xd2373a, 0.3), (cx + 0.07, y0 + 0.004, zf - 0.08), 10, 'z')
        scatola('pinzetta_a', 0.004, 0.004, 0.11, ac, (cx + 0.11, y0 + 0.002, zf - 0.28), 0.001)
        scatola('pinzetta_b', 0.004, 0.004, 0.11, ac, (cx + 0.12, y0 + 0.002, zf - 0.28), 0.001)
        # pipetta con la pompetta di gomma e due provette coricate
        cilindro('pipetta', 0.003, 0.12, VETRO(), (cx - 0.05, y0 + 0.004, zf - 0.32), 10, 'x')
        cilindro('pompetta', 0.009, 0.022, M('gomma_rossa', 0xb8262b, 0.6), (cx + 0.02, y0 + 0.009, zf - 0.32), 12, 'x')
        for i, c in enumerate((0x4cc3ff, 0xffd25a)):
            cilindro('provetta_coricata', 0.0075, 0.14, VETRO(), (cx - 0.04 + i * 0.05, y0 + 0.008, zf - 0.23), 12, 'x')
            cilindro('liquido_coricato', 0.005, 0.05, M('liq' + str(c), c, 0.1, 0, 0.75), (cx - 0.08 + i * 0.05, y0 + 0.008, zf - 0.23), 10, 'x')
    else:
        # cassetto in basso: scatola di guanti e rotolo di carta
        scatola('guanti', 0.24, 0.06, 0.12, M('guanti', 0x5aa0e0, 0.6), (cx, yb + 0.034, zf - 0.12), 0.004)
        cilindro('carta', 0.04, 0.2, M('carta', 0xf2f2ee, 0.8), (cx, yb + 0.044, zf - 0.3), 20, 'x')
    nuovi = [o for o in bpy.data.objects if o.parent is None and o.type == 'MESH' and o not in _gia_nei_cassetti and o is not parti_fisse
             and o.name.split('.')[0] in ('frontale', 'maniglia', 'fondo', 'fianco', 'retro', 'lente_anello', 'lente_vetro', 'lente_manico', 'spatola',
                                          'termometro', 'termometro_bulbo', 'pinzetta_a', 'pinzetta_b', 'pipetta', 'pompetta', 'provetta_coricata',
                                          'liquido_coricato', 'guanti', 'carta')]
    vuoto = bpy.data.objects.new('cassetto_%d' % n, None); bpy.context.scene.collection.objects.link(vuoto)
    vuoto.location = P(cx, yy, zf)
    bpy.context.view_layer.update()
    for o in nuovi:
        mw = o.matrix_world.copy(); o.parent = vuoto; o.matrix_world = mw
        _gia_nei_cassetti.add(o)

_gia_nei_cassetti = set()

# ---------------------------------------------------------------------------------------------------
# 1) BANCO
# ---------------------------------------------------------------------------------------------------
def banco():
    pulisci(); _gia_nei_cassetti.clear()
    # Banco a misura reale per lavorare SEDUTI (2026-12-04): piano a 76 cm dal pavimento, cioe' circa 44 cm sotto gli occhi
    # di uno studente seduto (occhi a circa 1,20 m). In three.js il banco si mette sul pavimento del laboratorio (vedi comune/banco.js).
    TOP_Y = 0.76
    nero = M('epossidica', 0x20282e, 0.30, 0.0)
    grigio = M('mobile', 0xc7d0d8, 0.55)
    grigioS = M('mobileS', 0x9ba7b1, 0.55)
    ac = M('acciaio', 0x9aa3ab, 0.35, 0.8)
    azzurro = M('maniglia', 0x2f7fd0, 0.4)
    z0, z1 = -1.04, -0.20
    zc, prof = (z0 + z1) / 2, z1 - z0
    scatola('piano', 1.78, 0.045, prof, nero, (0, TOP_Y - 0.0225, zc), 0.008)
    scatola('bordo_chiaro', 1.78, 0.006, prof + 0.001, M('bordo', 0xdfe5ea, 0.5), (0, TOP_Y - 0.048, zc), 0.002)
    # due mobiletti laterali a cassetti, spazio libero al centro per le ginocchia
    for sx in (-1, 1):
        cx = sx * 0.66
        scatola('mobile', 0.40, TOP_Y - 0.05, 0.78, grigio, (cx, (TOP_Y - 0.05) / 2 + 0.03, -0.62), 0.006)
        scatola('zoccolo', 0.40, 0.03, 0.74, M('zoccolo', 0x3a444d, 0.7), (cx, 0.015, -0.62), 0.002)
        for k in range(2):
            yy = TOP_Y - 0.14 - k * 0.30
            cassetto(len([o for o in bpy.data.objects if o.name.startswith('cassetto_')]), cx, yy, grigioS, azzurro, k == 0)
    # schiena del banco e traversa
    scatola('schiena', 0.95, TOP_Y - 0.25, 0.02, grigioS, (0, (TOP_Y - 0.25) / 2 + 0.15, -1.0), 0.003)
    scatola('traversa', 0.95, 0.06, 0.04, grigio, (0, TOP_Y - 0.10, -0.98), 0.003)
    # decorazioni solo negli angoli in fondo al piano (x oltre +-0.6): la zona centrale resta libera per gli esperimenti
    # v2.23: gli oggetti appoggiati stanno 1,5 mm SOPRA il piano: con la base sullo stesso piano del banco "lampeggiavano"
    SU = TOP_Y + 0.0015
    for i, (c, hh) in enumerate([(0x8a4b1a, 0.16), (0x8a4b1a, 0.13), (0xdfe8ee, 0.15), (0x2f6fb0, 0.14)]):
        bottiglia(-0.84 + i * 0.065, SU, -0.985, c, hh, 0.028)
    tornio('spruzzetta', [(0.0005, 0), (0.026, 0), (0.026, 0.1), (0.016, 0.125), (0.007, 0.14)], M('spruz', 0xf4f4ee, 0.4), (-0.60, SU, -0.975), 20, chiuso=True)
    # beccuccio al centro del collo (v2.21: prima era spostato di 2 cm), con la punta piegata in avanti
    cilindro('spruz_becco', 0.003, 0.05, M('spruz', 0xf4f4ee, 0.4), (-0.60, SU + 0.163, -0.975), 8)
    cilindro('spruz_punta', 0.0028, 0.035, M('spruz', 0xf4f4ee, 0.4), (-0.60, SU + 0.186, -0.96), 8, 'z')
    bunsen(0.80, SU, -0.96)
    becher(0.64, SU, -0.98, 0x58c8ff, 0.5)
    beuta(0.70, SU, -0.9, 0xffd25a, 0.35)
    esporta('banco')

# ---------------------------------------------------------------------------------------------------
# 1b) SEDIA da laboratorio (2026-12-04): sgabello girevole con schienale, base a cinque razze, colonna a gas.
# Origine = centro della base sul pavimento; la seduta guarda verso -z (il banco), lo schienale sta verso +z.
# Due oggetti: 'sedia_base' (razze, ruote, guaina della colonna: restano sul pavimento) e 'sedia_seduta'
# (seduta, schienale, asta interna: in three.js si alza/abbassa con l'impostazione "Sedia", l'asta scorre nella guaina).
# Misure da sedie da laboratorio comuni: seduta a 46 cm, 44 x 42 cm, schienale 40 x 26 cm.
# ---------------------------------------------------------------------------------------------------
def unisci(nome, oggetti):
    bpy.ops.object.select_all(action='DESELECT')
    for o in oggetti: o.select_set(True)
    bpy.context.view_layer.objects.active = oggetti[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = nome; ob.data.name = nome
    return ob

def sedia():
    pulisci()
    nero = M('plastica_nera', 0x23272b, 0.6)
    ac = M('acciaio', 0x9aa3ab, 0.35, 0.8)
    blu = M('seduta_blu', 0x2f5f9e, 0.55)
    base = []
    base.append(cilindro('mozzo', 0.045, 0.06, nero, (0, 0.085, 0), 16))
    for i in range(5):
        a = 2 * math.pi * i / 5
        dx, dz = math.sin(a), -math.cos(a)
        razza = scatola('razza', 0.05, 0.035, 0.27, nero, (0, 0, 0), 0.006)
        razza.rotation_euler = (0, 0, -a)          # rotazione attorno all'asse verticale (Z di Blender)
        razza.location = P(dx * 0.15, 0.075, dz * 0.15)
        base.append(razza)
        base.append(cilindro('ruota', 0.025, 0.022, nero, (dx * 0.28, 0.028, dz * 0.28), 12, 'x'))
        base.append(cilindro('perno', 0.008, 0.03, ac, (dx * 0.28, 0.06, dz * 0.28), 8))
    base.append(cilindro('guaina', 0.026, 0.20, nero, (0, 0.21, 0), 16))
    seduta = []
    seduta.append(cilindro('asta', 0.016, 0.30, ac, (0, 0.27, 0), 12))   # entra nella guaina: si vede quando la sedia si alza
    seduta.append(scatola('piastra', 0.24, 0.02, 0.24, nero, (0, 0.415, 0), 0.004))
    seduta.append(scatola('seduta', 0.44, 0.045, 0.42, blu, (0, 0.4375, 0), 0.018))
    seduta.append(scatola('bordo_seduta', 0.45, 0.012, 0.43, nero, (0, 0.412, 0), 0.004))   # profilo scuro sotto il cuscino
    seduta.append(scatola('supporto_schienale', 0.05, 0.36, 0.02, ac, (0, 0.58, 0.225), 0.004))
    sch = scatola('schienale', 0.40, 0.26, 0.04, blu, (0, 0.76, 0.24), 0.015)
    sch.rotation_euler = (math.radians(-8), 0, 0)
    seduta.append(sch)
    for o in base + seduta:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    unisci('sedia_base', base)
    unisci('sedia_seduta', seduta)
    esporta('sedia')

# ---------------------------------------------------------------------------------------------------
# 2) TUBO unitario (raggio 1, altezza 1): in codice si scala (r, lung, r). 3) VASCHETTA unitaria (1 x 1 x 1)
# ---------------------------------------------------------------------------------------------------
def tubo():
    pulisci()
    # tubo aperto con labbro leggermente svasato in alto; pareti sottili
    prof = [(1.0, 0.0), (1.0, 0.985), (1.07, 0.995), (1.08, 1.0)]
    parete_vetro('tubo', prof, 0.08, M('vetro', 0xdcecf4, 0.05, 0.0, 0.30), (0, 0, 0), 24)
    esporta('tubo')

def vaschetta():
    pulisci()
    # vaschetta di vetro rettangolare con spigoli smussati, aperta sopra: centro della base in (0,0,0), lato 1, altezza 1
    # (in codice si scala in x, y, z): bordo superiore con labbro
    vetro = M('vetro', 0xdcecf4, 0.05, 0.0, 0.26)
    bm = bmesh.new()
    def anello(hh, dx, dz, s):
        return [bm.verts.new(P(sx * (dx / 2 - (s if abs(k) < 1e-9 else 0)), hh, sz * (dz / 2))) for sx, sz, k in []]
    # profilo rettangolare con angoli arrotondati: n punti per angolo
    def contorno(dx, dz, rr, n=3):
        pts = []
        for cx, cz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for i in range(n + 1):
                a = math.radians(a0 + 90 * i / n)
                pts.append((cx * (dx / 2 - rr) + rr * math.cos(a), cz * (dz / 2 - rr) + rr * math.sin(a)))
        return pts
    livelli = [(0.0, 0.0, 0.07), (0.0, 0.0, 0.0)]
    # (altezza, riduzione dello spessore, ...) -> due contorni: esterno e interno
    esterno = [(0.0, 0.0), (0.02, 0.0), (0.985, 0.0), (1.0, 0.012)]
    interno = [(0.045, 0.045), (0.985, 0.045), (1.0, 0.04)]
    rings = []
    for hh, ins in esterno:
        pts = contorno(1.0 - 2 * ins, 1.0 - 2 * ins, 0.08)
        rings.append([bm.verts.new(P(x, hh, z)) for x, z in pts])
    for hh, ins in reversed(interno):
        pts = contorno(1.0 - 2 * ins, 1.0 - 2 * ins, 0.06)
        rings.append([bm.verts.new(P(x, hh, z)) for x, z in pts])
    n = len(rings[0])
    for a in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            try: bm.faces.new((rings[a][i], rings[a][j], rings[a + 1][j], rings[a + 1][i]))
            except ValueError: pass
    try: bm.faces.new(rings[0])
    except ValueError: pass
    try: bm.faces.new(rings[-1][::-1])
    except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    oggetto('vaschetta', bm, vetro, (0, 0, 0), liscio=True)
    esporta('vaschetta')

# ---------------------------------------------------------------------------------------------------
# 4) ARREDI DELLA STANZA (sostituiscono bancone, vetreria e armadietti disegnati in codice)
# ---------------------------------------------------------------------------------------------------
def arredi():
    pulisci()
    nero = M('epossidica', 0x20282e, 0.30)
    grigio = M('mobile', 0xc7d0d8, 0.55)
    grigioS = M('mobileS', 0x9ba7b1, 0.55)
    ac = M('acciaio', 0x9aa3ab, 0.35, 0.8)
    azz = M('maniglia', 0x2f7fd0, 0.4)
    # bancone lungo la parete di fondo (z da -4.95 a -4.25), alto 0.9
    scatola('bancone', 5.2, 0.9, 0.7, grigio, (0, 0.45, -4.6), 0.006)
    scatola('piano', 5.3, 0.04, 0.78, nero, (0, 0.92, -4.6), 0.008)
    for i in range(6):
        scatola('anta', 0.8, 0.7, 0.012, grigioS, (-2.1 + i * 0.84, 0.46, -4.245), 0.004)
        cilindro('maniglia', 0.006, 0.12, azz, (-2.1 + i * 0.84, 0.72, -4.23), 10, 'x')
    # lavello con rubinetto
    parete_vetro('lavello', [(0.17, 0.915), (0.17, 0.94)], 0.012, M('lavello', 0xb5bec6, 0.3, 0.7), (1.4, 0, -4.6), 24)
    cilindro('rub_asta', 0.012, 0.3, ac, (1.4, 1.08, -4.85), 12)
    cilindro('rub_becco', 0.01, 0.2, ac, (1.4, 1.24, -4.75), 12, 'z')
    # pensili con ante di vetro sulla parete di fondo, a sinistra della lavagna; mensola con vetreria a destra
    for sx in (-1,):
        for k in range(2):
            cx = -2.5 + k * 0.7
            scatola('pensile', 0.68, 0.7, 0.34, grigio, (cx, 1.75, -4.82), 0.006)
            scatola('anta_vetro', 0.6, 0.6, 0.008, M('vetro', 0xdcecf4, 0.05, 0.0, 0.30), (cx, 1.75, -4.645), 0.002)
            cilindro('maniglia', 0.005, 0.1, azz, (cx + 0.26, 1.75, -4.63), 10, 'y')
    scatola('mensola', 1.3, 0.03, 0.26, M('legno', 0xc99a5e, 0.7), (2.15, 1.5, -4.86), 0.004)
    scatola('mensola2', 1.3, 0.03, 0.26, M('legno', 0xc99a5e, 0.7), (2.15, 1.85, -4.86), 0.004)
    for i, c in enumerate([0x8a4b1a, 0xdfe8ee, 0x2f6fb0, 0x8a4b1a, 0xdfe8ee]):
        bottiglia(1.7 + i * 0.1, 1.515, -4.86, c, 0.17, 0.034)
    for i, c in enumerate([0x58c8ff, 0xffd25a, 0x7be08a]):
        beuta(1.7 + i * 0.16, 1.865, -4.86, c, 0.3)
    for i in range(3):
        becher(2.35 + i * 0.07, 1.865, -4.86, None)
    # sul bancone: microscopio semplice, bilancia, becher, beute, portaprovette
    # microscopio
    gr = M('micro', 0xd8dde1, 0.4, 0.2); nr = M('micronero', 0x22262a, 0.5)
    scatola('micro_base', 0.14, 0.02, 0.2, nr, (-1.5, 0.95, -4.55), 0.004)
    cilindro('micro_colonna', 0.012, 0.22, gr, (-1.5, 1.06, -4.62), 12)
    cilindro('micro_tubo', 0.018, 0.15, gr, (-1.5, 1.2, -4.57), 14, 'z'); 
    scatola('micro_piatto', 0.08, 0.008, 0.08, nr, (-1.5, 1.04, -4.5), 0.002)
    cilindro('micro_oculare', 0.01, 0.05, nr, (-1.5, 1.28, -4.61), 12)
    # bilancia
    scatola('bilancia', 0.2, 0.05, 0.24, M('bilancia', 0xe9edf0, 0.45), (-0.6, 0.965, -4.5), 0.006)
    cilindro('piatto_bilancia', 0.07, 0.006, ac, (-0.6, 1.0, -4.5), 22)
    scatola('display', 0.07, 0.02, 0.01, M('display', 0x2a4a3a, 0.3), (-0.6, 0.97, -4.375), 0.002)
    portaprovette(0.3, 0.94, -4.55)
    becher(0.7, 0.94, -4.55, 0x58c8ff, 0.5)
    becher(0.8, 0.94, -4.6, None)
    beuta(0.5, 0.94, -4.4, 0xf28ab2, 0.35)
    beuta(-0.2, 0.94, -4.6, 0xffd25a, 0.3)
    bunsen(-1.0, 0.94, -4.5)
    # armadietti alti lungo la parete sinistra (al posto di quelli a scatola) con maniglie e un po' di dettaglio
    for i in range(3):
        zc = -3.2 + i * 1.0
        scatola('armadio', 0.5, 1.9, 0.92, M('armadio', 0x6f8fb0, 0.5), (-3.23, 0.95, zc), 0.008)
        scatola('anta_a', 0.01, 0.85, 0.42, M('armadioA', 0x7fa0c2, 0.45), (-2.975, 1.35, zc - 0.22), 0.003)
        scatola('anta_b', 0.01, 0.85, 0.42, M('armadioA', 0x7fa0c2, 0.45), (-2.975, 1.35, zc + 0.22), 0.003)
        scatola('anta_c', 0.01, 0.8, 0.88, M('armadioA', 0x7fa0c2, 0.45), (-2.975, 0.45, zc), 0.003)
        cilindro('maniglia', 0.006, 0.18, ac, (-2.96, 1.35, zc - 0.05), 10, 'y')
        cilindro('maniglia', 0.006, 0.18, ac, (-2.96, 1.35, zc + 0.05), 10, 'y')
    # cappa chimica d'aspirazione in fondo a sinistra
    scatola('cappa', 1.2, 2.2, 0.7, M('cappa', 0xb9c6d1, 0.5), (-1.8, 1.1, -4.6), 0.01) if False else None
    # estintore e doccia d'emergenza a destra
    tornio('estintore', [(0.0005, 0), (0.06, 0), (0.07, 0.04), (0.07, 0.38), (0.04, 0.48), (0.015, 0.5)], M('estintore', 0xc9262c, 0.4, 0.2), (3.35, 0, -2.6), 20, chiuso=True)
    cilindro('estintore_collo', 0.016, 0.08, M('nero', 0x22262a, 0.5), (3.35, 0.54, -2.6), 12)
    esporta('laboratorio-arredi')

if __name__ == '__main__':
    tutti = ['banco', 'sedia', 'tubo', 'vaschetta', 'arredi']
    quale = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else tutti
    for q in quale or tutti:
        {'banco': banco, 'sedia': sedia, 'tubo': tubo, 'vaschetta': vaschetta, 'arredi': arredi}[q]()
