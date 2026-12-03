# Costruisce tutta l'orchestra e la sala ed esporta i file usati dalla lezione "Dirigi l'orchestra".
# Da riga di comando:  blender --background --python sorgenti-3d/orchestra/costruisci.py
# Da Blender aperto:   exec(open(p, encoding='utf-8').read(), {'__file__': p})      (p = percorso di questo file)
# Produce: orchestra.blend (qui) e, in sviluppo/musica/direzione-orchestra-RICA/modelli/:
#   orchestra.glb  una mesh per ogni PARTE riusabile, con l'origine nel suo perno
#   sala.glb       sala, lampade, spettatore
#   orchestra.json dove va ogni parte per ogni strumento (coordinate di three.js)
import bpy, json, math, os
from mathutils import Vector, Matrix

QUI = os.path.dirname(os.path.abspath(__file__))
for nome in ('utilita_mesh.py', 'figura.py', 'archi.py', 'fiati.py', 'sala.py'):
    exec(compile(open(os.path.join(QUI, nome), encoding='utf-8').read(), nome, 'exec'))
RADICE = os.path.abspath(os.path.join(QUI, '..', '..'))
MODELLI = os.path.join(RADICE, 'sviluppo', 'musica', 'direzione-orchestra-RICA', 'modelli')
os.makedirs(MODELLI, exist_ok=True)

# ---------- scena pulita ----------
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for col in list(bpy.data.collections):
    bpy.data.collections.remove(col)
for me in list(bpy.data.meshes):
    bpy.data.meshes.remove(me)
MAT = [materiale('opaco', 0.82), materiale('lucido', 0.32, 0.12)]


def collezione(nome):
    c = bpy.data.collections.new(nome)
    bpy.context.scene.collection.children.link(c)
    return c


PARTI, SALA = collezione('parti'), collezione('sala')
triangoli = {}


def parte(nome, p, perno=(0, 0, 0), col=PARTI):
    """Crea la mesh con i vertici relativi al perno e l'oggetto nell'origine."""
    ob = p.oggetto(nome, MAT, perno, collezione=col)
    ob.location = (0, 0, 0)
    ob.data.calc_loop_triangles()
    triangoli[nome] = len(ob.data.loop_triangles)
    return ob


def quat_three(m):
    q = m.to_quaternion()
    return [round(q.x, 6), round(q.z, 6), round(-q.y, 6), round(q.w, 6)]


# ---------- parti comuni ----------
parte('base_seduto', base_seduto())
parte('base_violoncello', base_violoncello())
parte('base_contrabbasso', base_contrabbasso())
parte('leggio', leggio(0.80))
parte('leggio_alto', leggio(1.08))
for i in range(len(TESTE)):
    parte(f'testa_{i}', testa(i))
parte('braccio_sup', segmento_braccio('sup'))
parte('avambraccio', segmento_braccio('avam'))

# ---------- strumenti ----------
PERNO = V(0.0, 0.02, 0.56)                              # fianchi: attorno a qui oscilla il busto
tipi = {}


def tipo(nome, funzione, base, leggio_nome, posto_leggio, perno=PERNO, alzo=0.0, arco_nome=None, arco_dati=None):
    p, rot = funzione()
    parte('busto_' + nome, p, perno)
    h = V(0, 0, alzo)
    t = dict(base=base, busto='busto_' + nome, perno=per_three(perno),
             testa=dict(pos=per_three(COLLO + h - perno), rot=quat_three(rot)),
             leggio=dict(nome=leggio_nome, pos=per_three(Vector(posto_leggio))))
    if arco_dati:
        a = arco_dati
        spalla = SPALLA_DX + h
        tallone = a['contatto'] + a['verso'] * a['s0']
        # controllo: il braccio deve arrivare alla mano per tutta la corsa dell'arco
        lontano = max((a['contatto'] + a['verso'] * s + a['polso'] - spalla).length for s in (a['sMin'], a['s0'], a['sMax']))
        print(f"{nome}: polso fino a {lontano:.3f} m dalla spalla (il braccio arriva a {L1 + L2:.3f})")
        t['arco'] = dict(nome=arco_nome, spalla=per_three(spalla - perno), tallone=per_three(tallone - perno), verso=per_three(a['verso']),
                         polso=per_three(a['polso']), polo=per_three(a['polo']), L1=L1, L2=L2, s0=a['s0'], sMin=a['sMin'], sMax=a['sMax'])
        if arco_nome not in triangoli:
            parte(arco_nome, arco(a['contatto'], a['verso'], a['su'], a['polso'], a['lunghezza'], a['s0']), tallone)
    tipi[nome] = t


tipo('violino', lambda: busto_violino(1.0), 'base_seduto', 'leggio', (-0.22, -0.66, 0), arco_nome='arco_violino', arco_dati=arco_violino_dati(1.0))
# la viola riusa l'archetto del violino: stessa presa, corde pochi millimetri piu' in la'
tipo('viola', lambda: busto_violino(1.12), 'base_seduto', 'leggio', (-0.22, -0.66, 0), arco_nome='arco_viola', arco_dati=arco_violino_dati(1.12))
tipo('violoncello', busto_violoncello, 'base_violoncello', 'leggio', (-0.56, -0.60, 0), arco_nome='arco_violoncello', arco_dati=arco_violoncello_dati())
tipo('contrabbasso', busto_contrabbasso, 'base_contrabbasso', 'leggio_alto', (-0.64, -0.50, 0), perno=PERNO + V(0, 0, ALZO_BASSO), alzo=ALZO_BASSO,
     arco_nome='arco_contrabbasso', arco_dati=arco_contrabbasso_dati())
tipo('flauto', busto_flauto, 'base_seduto', 'leggio', (0.17, -0.68, 0))
tipo('corno', busto_corno, 'base_seduto', 'leggio', (0.30, -0.68, 0))

# ---------- sala ----------
p_sala, p_luci = sala()
parte('sala', p_sala, col=SALA)
parte('luci', p_luci, col=SALA)
corpo, capo = spettatore()
parte('spettatore_corpo', corpo, col=SALA)
parte('spettatore_testa', capo, col=SALA)

dati = dict(tipi=tipi, teste=len(TESTE),
            pubblico=[per_three(V(x, y, z)) + [round(math.radians(a), 5)] for x, y, z, a in posti_pubblico()])
with open(os.path.join(MODELLI, 'orchestra.json'), 'w', encoding='utf-8', newline='\n') as f:
    json.dump(dati, f, ensure_ascii=False, separators=(',', ':'))


def esporta(col, file):
    for o in bpy.context.scene.objects:
        o.select_set(o.name in col.objects)
    opz = dict(filepath=os.path.join(MODELLI, file), export_format='GLB', export_yup=True, use_selection=True,
               export_animations=False, export_texcoords=False, export_cameras=False, export_lights=False)
    if 'export_vertex_color' in bpy.ops.export_scene.gltf.get_rna_type().properties:
        opz['export_vertex_color'] = 'MATERIAL'
    bpy.ops.export_scene.gltf(**opz)
    print(file, os.path.getsize(opz['filepath']), 'byte')


esporta(PARTI, 'orchestra.glb')
esporta(SALA, 'sala.glb')

# ---------- scena di anteprima nel .blend: le parti montate come nell'app, in fila ----------
def montato(nome_tipo, x, testa_n, col):
    t = tipi[nome_tipo]
    def copia(nome, pos, quat=None):
        o = bpy.data.objects.new(f'{nome_tipo}.{nome}', bpy.data.objects[nome].data)
        col.objects.link(o)
        o.location = pos
        if quat:
            o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = quat
        return o
    X = V(x, 0, 0)
    b3 = lambda a: V(a[0], -a[2], a[1])                     # da three a Blender
    perno = b3(t['perno']) + X
    copia(t['base'], X)
    copia(t['leggio']['nome'], b3(t['leggio']['pos']) + X)
    copia(t['busto'], perno)
    r = t['testa']['rot']
    from mathutils import Quaternion
    copia(f'testa_{testa_n}', perno + b3(t['testa']['pos']), Quaternion((r[3], r[0], -r[2], r[1])))
    if 'arco' in t:
        a = t['arco']
        S, T, ver, off, polo = (b3(a[k]) for k in ('spalla', 'tallone', 'verso', 'polso', 'polo'))
        H = T + off
        d = H - S; L = min(d.length, L1 + L2 - 0.002); n = d.normalized()
        q = (L1 * L1 - L2 * L2 + L * L) / (2 * L); h = math.sqrt(max(0.0, L1 * L1 - q * q))
        E = S + n * q + (polo - n * polo.dot(n)).normalized() * h
        copia('braccio_sup', perno + S, V(0, 0, -1).rotation_difference((E - S).normalized()))
        copia('avambraccio', perno + E, V(0, 0, -1).rotation_difference((H - E).normalized()))
        copia(a['nome'], perno + T)


ANTE = collezione('anteprima')
for i, n in enumerate(tipi):
    montato(n, (i - 2.5) * 1.35, i % len(TESTE), ANTE)
PARTI.hide_viewport = PARTI.hide_render = True
SALA.hide_viewport = SALA.hide_render = True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(QUI, 'orchestra.blend'), copy=True, compress=True)
for n, t in triangoli.items():
    print(f'  {n}: {t} triangoli')
for n, t in tipi.items():
    voci = [t['base'], t['leggio']['nome'], t['busto'], 'testa_0'] + (['braccio_sup', 'avambraccio', t['arco']['nome']] if 'arco' in t else [])
    print(f'{n}: {sum(triangoli[v] for v in voci)} triangoli per musicista')
