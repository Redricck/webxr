# La sala da concerto: palcoscenico di legno, pedana dei fiati, camera acustica, pareti con lesene e palchi,
# platea dietro il direttore, podio con corrimano, lampade e lo spettatore (ripetuto dall'app).
# Il direttore sta in (0,0,0) e guarda verso +Y di Blender (= -Z di three.js). Si usa da costruisci.py.

PARQUET = [lineare(c) for c in (0x8a5a32, 0x7d4f2b, 0x956338, 0x85552f, 0x724827)]
NOCE, NOCE_CHIARO, ACERO_SALA = lineare(0x3b2415), lineare(0x7a5030), lineare(0xb9834c)
PARETE, STUCCO, ORO = lineare(0x4a1c22), lineare(0xcdbb98), lineare(0xc79a3a)
VELLUTO, VELLUTO_SCURO, PAVIMENTO_SALA = lineare(0x7c1220), lineare(0x4c0a14), lineare(0x2a1a18)
LUCE, LUCE_CALDA = lineare(0xfff1cf), lineare(0xffd28a)

FRONTE = -1.35            # bordo del palco verso il pubblico (y di Blender)
PLATEA_Z = -0.55          # il pavimento della platea e' piu' in basso del palco


def tavole(p, y0, y1, x0, x1, z=0.0, passo=0.17):
    """Parquet: tavole di tonalita' diverse, con giunti sfalsati."""
    x, n = x0, 0
    while x < x1 - 0.001:
        w = min(passo, x1 - x)
        y, k = y0, 0
        while y < y1 - 0.001:
            lung = 1.1 + ((n * 7 + k * 5) % 6) * 0.23
            yy = min(y1, y + lung)
            p.aggiungi([(x + 0.004, y + 0.004, z), (x + w - 0.004, y + 0.004, z), (x + w - 0.004, yy - 0.004, z), (x + 0.004, yy - 0.004, z)],
                       [[0, 1, 2, 3]], PARQUET[(n * 3 + k * 2) % len(PARQUET)], lucido=True)
            y, k = yy, k + 1
        x, n = x + w, n + 1
    p.aggiungi([(x0, y0, z - 0.004), (x1, y0, z - 0.004), (x1, y1, z - 0.004), (x0, y1, z - 0.004)], [[0, 1, 2, 3]], NOCE)


def settore(p, r0, r1, a0, a1, z0, z1, colore, n=18, lucido=False):
    """Pedana ad arco: angoli in gradi dal davanti del direttore (+ = a destra)."""
    anelli = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        P = lambda r, z: V(math.sin(a) * r, math.cos(a) * r, z)
        anelli.append([P(r0, z0), P(r1, z0), P(r1, z1), P(r0, z1)])
    p.anelli(anelli, colore, lucido)


def parete(p, a, b, z0, z1, colore, spess=0.08, lucido=False):
    a, b = V(a[0], a[1], 0), V(b[0], b[1], 0)
    d = (b - a).normalized(); n = V(-d.y, d.x, 0) * spess / 2
    p.anelli([[q - n + V(0, 0, z0), q + n + V(0, 0, z0), q + n + V(0, 0, z1), q - n + V(0, 0, z1)] for q in (a, b)], colore, lucido)


def sala():
    p, luci = Parte(), Parte()
    # palcoscenico e frontale
    tavole(p, FRONTE, 5.7, -6.8, 6.8)
    p.scatola((0, FRONTE - 0.03, PLATEA_Z / 2), (13.6, 0.06, -PLATEA_Z), NOCE, lucido=True)
    p.scatola((0, FRONTE - 0.055, -0.035), (13.6, 0.05, 0.05), ORO, lucido=True)
    # pedane: fiati (r 3.2 - 4.65) e bordo dorato
    settore(p, 3.22, 4.65, -38, 38, 0.0, 0.176, NOCE_CHIARO, 24)
    settore(p, 3.20, 3.24, -38, 38, 0.155, 0.181, ORO, 24, True)
    # camera acustica: pannelli curvi di legno chiaro con listelli, dietro l'orchestra
    n = 17
    for i in range(n):
        a0, a1 = math.radians(-68 + 136 * i / n), math.radians(-68 + 136 * (i + 1) / n)
        am = (a0 + a1) / 2
        P = lambda a, r: (math.sin(a) * r, math.cos(a) * r)
        parete(p, P(a0 + 0.006, 5.35), P(a1 - 0.006, 5.35), 0.0, 3.9, mescola(ACERO_SALA, NOCE_CHIARO, 0.25 + 0.25 * (i % 2)), 0.09, True)
        for z in (0.95, 2.45):
            parete(p, P(a0 + 0.016, 5.285), P(a1 - 0.016, 5.285), z, z + 1.25, mescola(ACERO_SALA, STUCCO, 0.12 * (i % 3)), 0.035, True)
        parete(p, P(a0 + 0.001, 5.27), P(a1 - 0.001, 5.27), 0.0, 0.82, NOCE, 0.05, True)           # zoccolatura continua
        parete(p, P(a0 + 0.001, 5.24), P(a1 - 0.001, 5.24), 0.82, 0.87, ORO, 0.03, True)
        q = P(am, 5.22)
        luci.ellissoide((q[0], q[1], 3.80), (0.075, 0.075, 0.035), LUCE_CALDA, 8, 4)
    # canopo (riflettore sopra il palco) e cornice
    settore(p, 3.9, 5.5, -68, 68, 3.9, 4.02, NOCE, 34)
    settore(p, 3.86, 3.92, -68, 68, 3.88, 3.94, ORO, 34, True)
    # pareti laterali con lesene, applique e due ordini di palchi
    for s in (1, -1):
        x = s * 6.85
        parete(p, (x, -7.2), (x, 2.2), PLATEA_Z, 4.4, PARETE)
        parete(p, (x, 2.0), (s * 4.95, 2.0), 0.0, 4.4, PARETE)
        for y in (-6.4, -4.4, -2.4, -0.4, 1.6):
            p.scatola((s * 6.76, y, 1.95), (0.10, 0.24, 5.0), STUCCO)
            p.scatola((s * 6.73, y, 4.28), (0.16, 0.36, 0.14), ORO, lucido=True)
            luci.ellissoide((s * 6.66, y, 2.35), (0.055, 0.055, 0.095), LUCE_CALDA, 8, 5)
            p.tubo([(s * 6.78, y, 2.20), (s * 6.66, y, 2.24)], 0.018, ORO, lati=6, lucido=True)
        for z in (2.75,):
            p.scatola((s * 6.45, -3.4, z), (0.75, 6.4, 0.10), NOCE)
            p.scatola((s * 6.08, -3.4, z + 0.28), (0.05, 6.4, 0.46), VELLUTO)
            p.scatola((s * 6.08, -3.4, z + 0.54), (0.09, 6.4, 0.06), ORO, lucido=True)
            p.scatola((s * 6.05, -3.4, z + 0.02), (0.05, 6.4, 0.07), ORO, lucido=True)
        # tende ai lati della camera acustica
        for i in range(9):
            y = 2.15 + i * 0.001
            xx = s * (4.98 + i * 0.215)
            p.tubo([(xx, y + 0.07 * (i % 2), 0.0), (xx, y + 0.07 * (i % 2), 4.4)], 0.13, VELLUTO if i % 2 else VELLUTO_SCURO, lati=8)
    # platea: pavimento, corsia, file di poltrone rivolte al palco, parete di fondo con porte
    p.aggiungi([(-6.85, -7.2, PLATEA_Z), (6.85, -7.2, PLATEA_Z), (6.85, FRONTE, PLATEA_Z), (-6.85, FRONTE, PLATEA_Z)], [[0, 1, 2, 3]], PAVIMENTO_SALA)
    p.scatola((0, -4.3, PLATEA_Z + 0.006), (0.85, 5.6, 0.012), VELLUTO_SCURO)
    for x, y, z in posti_platea():
        p.scatola((x, y - 0.22, z + 0.62), (0.50, 0.09, 0.56), VELLUTO)
        p.scatola((x, y - 0.22, z + 0.915), (0.53, 0.11, 0.045), NOCE, lucido=True)
        p.scatola((x, y, z + 0.38), (0.48, 0.40, 0.09), VELLUTO_SCURO)
        for sx in (-0.27, 0.27):
            p.scatola((x + sx, y - 0.03, z + 0.30), (0.05, 0.42, 0.55), NOCE, lucido=True)
    for k in range(4):                                  # gradoni della platea
        y = -2.75 - k * 1.05
        if k:
            p.scatola((0, y - 0.1, PLATEA_Z + k * 0.09), (13.6, 1.05, k * 0.18), PAVIMENTO_SALA)
    parete(p, (-6.85, -7.2), (6.85, -7.2), PLATEA_Z, 4.4, PARETE)
    for x in (-4.2, 0.0, 4.2):
        p.scatola((x, -7.13, 1.0), (1.15, 0.05, 2.1), NOCE, lucido=True)
        p.scatola((x, -7.10, 2.10), (1.35, 0.06, 0.10), ORO, lucido=True)
        luci.scatola((x, -7.09, 2.32), (0.42, 0.04, 0.09), lineare(0x7dffb0))
    # palchi laterali per il pubblico (gradinate)
    for s in (1, -1):
        for fila in range(2):
            x0, alt = s * (5.15 + fila * 0.80), 0.22 + fila * 0.34
            p.scatola((x0, -0.2, alt / 2), (0.80, 2.9, alt), NOCE_CHIARO)
        p.scatola((s * 4.72, -0.2, 0.30), (0.05, 2.9, 0.60), NOCE, lucido=True)
        p.scatola((s * 4.72, -0.2, 0.62), (0.09, 2.9, 0.045), ORO, lucido=True)
    # lampadari
    for x, y, z in ((-3.2, -3.6, 3.9), (3.2, -3.6, 3.9)):
        p.tubo([(x, y, 4.6), (x, y, z)], 0.012, ORO, lati=5, lucido=True)
        for r, dz, m in ((0.42, 0.0, 12), (0.24, 0.22, 8)):
            p.tubo([(x + math.cos(i / 16 * 2 * math.pi) * r, y + math.sin(i / 16 * 2 * math.pi) * r, z + dz) for i in range(17)], 0.016, ORO, lati=5, lucido=True)
            for i in range(m):
                a = i / m * 2 * math.pi
                luci.ellissoide((x + math.cos(a) * r, y + math.sin(a) * r, z + dz + 0.07), (0.028, 0.028, 0.055), LUCE, 6, 4)
    # podio del direttore (alto 14 cm come prima) con corrimano alle spalle
    def disco(r, z0, z1, colore, lucido=False, n=28):
        p.anelli([[V(math.cos(i / n * 2 * math.pi) * r, -0.05 + math.sin(i / n * 2 * math.pi) * r, z) for i in range(n)] for z in (z0, z1)], colore, lucido)
    disco(0.62, 0.0, 0.05, NOCE, True)
    disco(0.56, 0.05, 0.125, NOCE, True)
    disco(0.575, 0.105, 0.128, ORO, True)
    disco(0.52, 0.125, 0.140, VELLUTO)
    arco_p = [(math.sin(math.radians(a)) * 0.53, -0.05 - math.cos(math.radians(a)) * 0.53) for a in range(-62, 63, 31)]
    for x, y in arco_p:
        p.tubo([(x, y, 0.12), (x, y, 1.0)], 0.013, ORO, lati=6, lucido=True)
    p.tubo([(math.sin(math.radians(a)) * 0.53, -0.05 - math.cos(math.radians(a)) * 0.53, 1.01) for a in range(-66, 67, 11)], 0.024, NOCE, lati=8, lucido=True)
    return p, luci


def posti_platea():
    posti = []
    for k in range(4):
        y = -2.65 - k * 1.05
        z = PLATEA_Z + k * 0.18
        for i in range(-5, 6):
            if i == 0:
                continue
            posti.append((i * 0.60 + (0.14 if i > 0 else -0.14), y, z))
    return posti


def posti_pubblico():
    """Dove l'app mette gli spettatori seduti: (x, y_blender, z, direzione in gradi attorno a Z)."""
    out = [(x, y + 0.02, z, 0.0) for x, y, z in posti_platea()]
    for s in (1, -1):
        for fila in range(2):
            for k in range(5):
                out.append((s * (5.15 + fila * 0.80), -1.35 + k * 0.58 + fila * 0.2, 0.22 + fila * 0.34 - 0.38, s * 90.0 + 0.0))
    return out


def spettatore():
    """Spettatore seduto, rivolto a +Y (il palco). Il vestito e' bianco: lo colora l'app, uno per uno."""
    corpo, capo = Parte(), Parte()
    B = (1.0, 1.0, 1.0, 1.0)
    corpo.anelli([[V(math.cos(i / 8 * 2 * math.pi) * rx, y + math.sin(i / 8 * 2 * math.pi) * ry, z) for i in range(8)]
                  for z, rx, ry, y in ((0.40, 0.15, 0.12, -0.02), (0.62, 0.14, 0.10, -0.04), (0.82, 0.19, 0.11, -0.05), (0.92, 0.09, 0.07, -0.05))], B)
    for s in (1, -1):
        corpo.tubo([(s * 0.18, -0.05, 0.84), (s * 0.20, -0.02, 0.60), (s * 0.08, 0.14, 0.55)], [0.045, 0.036, 0.026], B, lati=5)
        corpo.tubo([(s * 0.08, -0.03, 0.45), (s * 0.11, 0.30, 0.47), (s * 0.11, 0.32, 0.10)], [0.07, 0.055, 0.04], (0.25, 0.25, 0.25, 1), lati=5)
    pelle = (1.0, 1.0, 1.0, 1.0)
    capo.ellissoide((0, -0.045, 1.045), (0.077, 0.088, 0.100), pelle, 10, 7)
    capo.ellissoide((0, -0.062, 1.078), (0.084, 0.090, 0.080), (0.10, 0.07, 0.05, 1), 10, 6)
    capo.tubo([(0, -0.045, 0.90), (0, -0.045, 0.97)], 0.032, pelle, lati=6)
    return corpo, capo
