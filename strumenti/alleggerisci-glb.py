"""Alleggerisce un file GLB senza cambiarne l'aspetto:
  - immagini (texture): ridotte a un lato massimo e salvate in JPEG (PNG solo se hanno una trasparenza vera);
  - colori nei vertici (COLOR_0): da 4 numeri decimali (16 byte) a 4 byte per vertice (formato standard glTF,
    "unsigned byte normalized": 256 livelli per canale, uguale a quello che si vede).
Geometrie, materiali e nomi restano identici. Serve per i modelli dei controller (comune/profili), per l'orchestra
(da rilanciare dopo sorgenti-3d/orchestra/costruisci.py) e per qualsiasi GLB pesante per il Pico 4.

Uso:  python strumenti/alleggerisci-glb.py <file.glb> [lato_max=512] [qualita_jpeg=85]
Il file viene sovrascritto (tenere l'originale in git per tornare indietro). Richiede Pillow (pip install pillow).
"""
import io, json, struct, sys
from PIL import Image


def leggi_glb(percorso):
    b = open(percorso, 'rb').read()
    assert b[:4] == b'glTF', 'non e\' un file GLB'
    lj = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + lj])
    ofs = 20 + lj
    lb = struct.unpack('<I', b[ofs:ofs + 4])[0]
    binario = b[ofs + 8:ofs + 8 + lb]
    return j, binario


def scrivi_glb(percorso, j, binario):
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    binario += b'\0' * ((4 - len(binario) % 4) % 4)
    tot = 12 + 8 + len(js) + 8 + len(binario)
    with open(percorso, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, tot))
        f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js)
        f.write(struct.pack('<I4s', len(binario), b'BIN\0')); f.write(binario)


def alleggerisci(percorso, lato=512, qualita=85):
    j, binario = leggi_glb(percorso)
    viste = j['bufferViews']
    pezzi = [binario[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in viste]
    for im in j.get('images', []):
        if 'bufferView' not in im: continue
        i = im['bufferView']
        img = Image.open(io.BytesIO(pezzi[i])); img.load()
        prima = len(pezzi[i])
        if max(img.size) > lato: img.thumbnail((lato, lato), Image.LANCZOS)
        trasparente = img.mode in ('RGBA', 'LA') and img.getchannel('A').getextrema()[0] < 250
        out = io.BytesIO()
        if trasparente:
            img.save(out, 'PNG', optimize=True); im['mimeType'] = 'image/png'
        else:
            img.convert('L' if img.mode in ('L', 'LA') else 'RGB').save(out, 'JPEG', quality=qualita, optimize=True); im['mimeType'] = 'image/jpeg'
        if len(out.getvalue()) < prima: pezzi[i] = out.getvalue()
        print(f'  immagine {i}: {prima // 1024} KB -> {len(pezzi[i]) // 1024} KB ({img.size[0]}x{img.size[1]}, {im["mimeType"]})')
    # Colori nei vertici: da FLOAT (5126) a UNSIGNED_BYTE normalizzato (5121), sempre 4 componenti (allineamento a 4 byte)
    fatti = set()
    for m in j.get('meshes', []):
        for pr in m['primitives']:
            ia = pr['attributes'].get('COLOR_0')
            if ia is None or ia in fatti: continue
            acc = j['accessors'][ia]
            if acc['componentType'] != 5126 or acc.get('sparse'): continue
            v = viste[acc['bufferView']]
            nc = {'VEC3': 3, 'VEC4': 4}[acc['type']]
            stride = v.get('byteStride', nc * 4)
            base = acc.get('byteOffset', 0)
            dati = pezzi[acc['bufferView']]
            uso = sum(1 for a2 in j['accessors'] if a2.get('bufferView') == acc['bufferView'])
            if uso != 1 or stride != nc * 4: continue   # vista condivisa o interlacciata: la lascio com'e'
            nuovo_c = bytearray(acc['count'] * 4)
            for k in range(acc['count']):
                val = struct.unpack_from('<%df' % nc, dati, base + k * stride)
                for c in range(4):
                    x = val[c] if c < nc else 1.0
                    nuovo_c[k * 4 + c] = max(0, min(255, round(x * 255)))
            prima = len(dati)
            pezzi[acc['bufferView']] = bytes(nuovo_c)
            v.pop('byteStride', None)
            acc['componentType'] = 5121; acc['normalized'] = True; acc['type'] = 'VEC4'; acc['byteOffset'] = 0
            acc.pop('min', None); acc.pop('max', None)
            fatti.add(ia)
            print(f'  colori accessor {ia}: {prima // 1024} KB -> {len(nuovo_c) // 1024} KB')
    # Ricompone il blocco binario (allineamento a 4 byte) e aggiorna gli scostamenti
    nuovo = bytearray()
    for v, p in zip(viste, pezzi):
        nuovo += b'\0' * ((4 - len(nuovo) % 4) % 4)
        v['byteOffset'] = len(nuovo); v['byteLength'] = len(p); nuovo += p
    j['buffers'][0]['byteLength'] = len(nuovo)
    scrivi_glb(percorso, j, bytes(nuovo))


if __name__ == '__main__':
    f = sys.argv[1]
    lato = int(sys.argv[2]) if len(sys.argv) > 2 else 512
    q = int(sys.argv[3]) if len(sys.argv) > 3 else 85
    import os
    p = os.path.getsize(f); print(f)
    alleggerisci(f, lato, q)
    print(f'  {p // 1024} KB -> {os.path.getsize(f) // 1024} KB')
