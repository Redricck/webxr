# La figura umana in frac (busto, braccia, mani, teste), sedie e leggii: parti comuni a tutti i musicisti.
# Si usa solo da costruisci.py, che prima esegue utilita_mesh.py nello stesso spazio dei nomi.

# ---------- colori ----------
FRAC, SATIN, CAMICIA = lineare(0x1c1d24), lineare(0x0e0e13), lineare(0xeeece6)
PANTALONI, SCARPE = lineare(0x17181e), lineare(0x0b0a0c)
OCCHIO, IRIDE = lineare(0xded6cc), lineare(0x2c1d14)
PELLE = lineare(0xd9a784)                          # mani e collo (le teste hanno i loro colori)
LEGNO_SEDIA, SEDUTA, METALLO = lineare(0x2a1b12), lineare(0x4a1418), lineare(0x23252b)
CARTA, INCHIOSTRO = lineare(0xf4efdc), lineare(0x2a2824)

SPALLA_SX, SPALLA_DX = V(0.168, 0.012, 1.045), V(-0.168, 0.012, 1.045)
L1, L2 = 0.285, 0.262                              # braccio e avambraccio (fino al polso)
COLLO = V(0.0, -0.004, 1.178)                      # perno della testa

SEZIONI = [  # z, semi-larghezza, semi-profondita', spostamento avanti/indietro
    (0.505, 0.140, 0.100, 0.030), (0.560, 0.147, 0.108, 0.026), (0.660, 0.128, 0.094, 0.016), (0.760, 0.134, 0.100, 0.006),
    (0.880, 0.158, 0.114, 0.000), (0.980, 0.176, 0.108, 0.002), (1.050, 0.186, 0.094, 0.006), (1.095, 0.150, 0.080, 0.008),
    (1.125, 0.088, 0.064, 0.006), (1.145, 0.050, 0.050, 0.002)]
ESP = 2.7                                          # sezione a "rettangolo arrotondato"


def sez(z):
    return interpola(SEZIONI, z)


def davanti(x, z, fuori=0.0):
    """Punto sulla superficie anteriore della giacca."""
    rx, ry, dy = sez(z)
    q = min(0.98, abs(x / rx))
    return V(x, dy - ry * (1 - q ** ESP) ** (1 / ESP) - fuori, z)


def giacca(p, code=True):
    zs = [0.505, 0.56, 0.66, 0.76, 0.88, 0.98, 1.05, 1.095, 1.125, 1.145]
    anelli = []
    for z in zs:
        rx, ry, dy = sez(z)
        a = []
        for i in range(18):
            t = 2 * math.pi * i / 18
            c, s = math.cos(t), math.sin(t)
            a.append(V(rx * math.copysign(abs(c) ** (2 / ESP), c), dy + ry * math.copysign(abs(s) ** (2 / ESP), s), z))
        anelli.append(a)
    p.anelli(anelli, FRAC)

    def striscia(righe, colore, fuori, lucido=False, n=4):
        """righe: [(z, x_da, x_a)] -> fascia appoggiata sul petto."""
        punti, facce = [], []
        for z, a, b in righe:
            punti += [davanti(a + (b - a) * i / (n - 1), z, fuori) for i in range(n)]
        for k in range(len(righe) - 1):
            for i in range(n - 1):
                facce.append([k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i])
        p.aggiungi(punti, facce, colore, lucido)
    zs_v = [0.79, 0.88, 0.98, 1.05, 1.095, 1.135]
    mez = lambda z: min(0.006 + (z - 0.79) * 0.19, 0.052 if z < 1.10 else 0.045 - (z - 1.11) * 0.5)
    striscia([(z, -mez(z), mez(z)) for z in zs_v], CAMICIA, 0.0045, n=5)
    for s in (1, -1):                                  # risvolti di raso
        righe = [(z, s * mez(z), s * (mez(z) + 0.006 + 0.036 * max(0.0, 1 - abs(z - 1.02) / 0.24))) for z in zs_v[:-1]]
        striscia(righe, SATIN, 0.0075, True, 3)
    striscia([(0.535, -0.12, 0.12), (0.60, -0.115, 0.115)], SATIN, 0.004, True, 5)    # fascia in vita
    for z in (0.87, 0.97):                             # bottoni della camicia
        p.ellissoide(davanti(0, z, 0.006), (0.0045, 0.003, 0.0045), SATIN, 5, 2, True)
    p.tubo([(0, 0.000, 1.128), (0.002, -0.004, 1.158)], [0.047, 0.045], CAMICIA, lati=10, tappi=(False, False))
    for s in (1, -1):                                  # papillon
        c = davanti(0, 1.108, 0.018)
        p.anelli([[c + V(s * 0.004, 0, 0.005), c + V(s * 0.004, -0.007, 0), c + V(s * 0.004, 0, -0.005), c + V(s * 0.004, 0.004, 0)],
                  [c + V(s * 0.030, 0, 0.014), c + V(s * 0.030, -0.006, 0), c + V(s * 0.030, 0, -0.014), c + V(s * 0.030, 0.004, 0)]], SATIN, True)
    if code:                                           # code del frac, dietro la sedia
        for s in (1, -1):
            p.anelli([[V(s * 0.004, 0.125 + d, z), V(s * larg, 0.120 + d, z), V(s * larg, 0.131 + d, z), V(s * 0.004, 0.136 + d, z)]
                      for z, larg, d in ((0.62, 0.12, 0.0), (0.54, 0.115, 0.045), (0.46, 0.105, 0.115), (0.30, 0.070, 0.132))], FRAC)


def collo(p, rot):
    """Il collo segue l'inclinazione della testa (rot = Matrix 4x4)."""
    p.tubo([(0, 0.005, 1.11), COLLO + rot @ V(0.002, -0.002, 0.040)], [0.040, 0.037], PELLE, lati=9)


def braccio(p, spalla, gomito, polso):
    """Un braccio fermo (fa parte del busto)."""
    s, g, w = Vector(spalla), Vector(gomito), Vector(polso)
    p.ellissoide(s, (0.056, 0.054, 0.052), FRAC, 9, 5)
    p.tubo([s, s.lerp(g, 0.5), g], [0.052, 0.046, 0.040], FRAC, lati=8, liscia=2)
    p.ellissoide(g, (0.040, 0.040, 0.040), FRAC, 8, 4)
    p.tubo([g, g.lerp(w, 0.45), w.lerp(g, 0.06)], [0.040, 0.037, 0.026], FRAC, lati=8, liscia=2)
    p.tubo([w.lerp(g, 0.09), w.lerp(g, 0.0)], [0.0245, 0.0235], CAMICIA, lati=8)


def dito(p, punti, r=0.0085):
    p.tubo(punti, [r, r * 0.92, r * 0.82, r * 0.66][:len(punti)], PELLE, lati=5)
    p.ellissoide(punti[-1], (r * 0.66,) * 3, PELLE, 5, 2)


def palmo(p, punti, largo=0.027, asse=None):
    p.tubo(punti, [0.022, largo, 0.021], PELLE, lati=8, liscia=2, schiaccia=0.55, asse=asse)


# ---------- teste: forma neutra attorno al perno del collo; l'inclinazione la mette l'app ----------
TESTE = [  # pelle, labbra, capelli, riflesso, acconciatura
    (0xd9a784, 0xa8665a, 0x35200f, 0x5a3a1e, 'corti'),
    (0xf0c6a4, 0xc07468, 0x8a5a24, 0xb98a45, 'raccolti'),
    (0x9a684a, 0x7c4a40, 0x100c0a, 0x2a201a, 'corti'),
    (0xe2b596, 0xa96a60, 0x8f8d8a, 0xc9c6c0, 'corti'),
]
CRANIO = [  # z, semi-larghezza, davanti, dietro
    (-0.108, 0.010, -0.058, -0.040), (-0.098, 0.030, -0.074, -0.012), (-0.080, 0.048, -0.080, 0.022), (-0.058, 0.061, -0.082, 0.050),
    (-0.035, 0.069, -0.082, 0.072), (-0.010, 0.073, -0.080, 0.086), (0.012, 0.076, -0.083, 0.092), (0.040, 0.076, -0.081, 0.091),
    (0.066, 0.068, -0.070, 0.080), (0.088, 0.050, -0.050, 0.060), (0.100, 0.026, -0.026, 0.034), (0.105, 0.006, -0.004, 0.010)]


def anello_cranio(z, hw, fa, re, n, gonfio=0.0, stretto=1.0):
    a = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        cy, ry = (fa + re) / 2, (re - fa) / 2
        a.append(V((hw + gonfio) * math.copysign(abs(c) ** 0.88, c) * stretto, cy + (ry + gonfio) * math.copysign(abs(s) ** 0.88, s) * stretto, z))
    return a


def testa(n_var):
    pelle, labbra, capelli, riflesso, stile = TESTE[n_var]
    PE, LA, CA, RI = lineare(pelle), lineare(labbra), lineare(capelli), lineare(riflesso)
    p = Parte()
    righe = [CRANIO[i] for i in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11)]
    p.anelli([anello_cranio(*r, 16) for r in righe], PE)
    p.anelli([[V(-0.007, -0.078, 0.022), V(0.007, -0.078, 0.022), V(0, -0.086, 0.022)],
              [V(-0.011, -0.079, -0.012), V(0.011, -0.079, -0.012), V(0, -0.098, -0.012)],
              [V(-0.014, -0.078, -0.026), V(0.014, -0.078, -0.026), V(0, -0.101, -0.025)],
              [V(-0.008, -0.078, -0.033), V(0.008, -0.078, -0.033), V(0, -0.090, -0.032)]], PE)
    for s in (1, -1):
        p.ellissoide(V(s * 0.028, -0.0775, 0.010), (0.0115, 0.0055, 0.0058), OCCHIO, 8, 4)
        p.ellissoide(V(s * 0.028, -0.0828, 0.0095), (0.0045, 0.0020, 0.0048), IRIDE, 6, 3, True)
        p.tubo([V(s * 0.015, -0.0845, 0.0185), V(s * 0.028, -0.086, 0.0185), V(s * 0.041, -0.080, 0.016)], [0.0030, 0.0036, 0.0024], PE, lati=4)
        p.tubo([V(s * 0.013, -0.0845, 0.029), V(s * 0.029, -0.087, 0.032), V(s * 0.046, -0.077, 0.028)], [0.0032, 0.0033, 0.0016], CA, lati=4)
        p.ellissoide(V(s * 0.075, 0.012, -0.004), (0.008, 0.017, 0.026), PE, 6, 4)
    p.tubo([V(-0.021, -0.0765, -0.050), V(-0.008, -0.0835, -0.0485), V(0, -0.0832, -0.0495), V(0.008, -0.0835, -0.0485), V(0.021, -0.0765, -0.050)],
           [0.0012, 0.0033, 0.0030, 0.0033, 0.0012], LA, lati=4)
    p.tubo([V(-0.017, -0.0765, -0.055), V(0, -0.0825, -0.0565), V(0.017, -0.0765, -0.055)], [0.0012, 0.0040, 0.0012], LA, lati=4)
    # capelli: calotta che segue il cranio
    n, quote = 20, 7
    lunghi = stile == 'raccolti'
    anelli = []
    for k in range(quote + 1):
        a = []
        for i in range(n):
            t = 2 * math.pi * i / n
            c, s = math.cos(t), math.sin(t)
            front, dietro, fianco = max(0.0, -s), max(0.0, s), max(0.0, abs(c) - 0.93) * 14
            z0 = -0.012 + 0.080 * front ** 1.5 - (0.075 if lunghi else 0.058) * dietro ** 1.3 - (0.045 if lunghi else 0.016) * fianco
            z = z0 + (0.108 - z0) * math.sin(k / quote * math.pi / 2)
            hw, fa, re = interpola(CRANIO, min(z, 0.105))
            gonfio = 0.0015 + (0.010 if lunghi else 0.0075) * math.sin(min(1.0, k / 2) * math.pi / 2) + 0.0014 * math.sin(i * 2.3 + k * 1.7)
            q = anello_cranio(z + gonfio * 0.7 * (k / quote), hw, fa, re, n, gonfio, 1.0 if k < quote else 0.3)[i]
            a.append(q)
        anelli.append(a)
    tinta = lambda pt, i: mescola(CA, RI, 0.5 + 0.5 * math.sin(pt.x * 700 + pt.y * 260))
    p.anelli(anelli, tinta, tappi=(False, True))
    if lunghi:                                          # chignon
        p.ellissoide(V(0, 0.105, -0.012), (0.045, 0.036, 0.042), tinta, 12, 7)
    p.trasforma(Matrix.Translation(V(0, 0, 0.093)))     # centro del cranio sopra il perno del collo
    return p


def segmento_braccio(parte):
    """Braccio mobile (arco): modellato dall'origine verso il basso."""
    p = Parte()
    if parte == 'sup':
        p.ellissoide((0, 0, 0), (0.056, 0.054, 0.052), FRAC, 9, 5)
        p.tubo([(0, 0, 0), (0, 0, -L1 * 0.5), (0, 0, -L1)], [0.052, 0.046, 0.040], FRAC, lati=8, liscia=2)
        p.ellissoide((0, 0, -L1), (0.040, 0.040, 0.040), FRAC, 8, 4)
    else:
        p.tubo([(0, 0, 0), (0, 0, -L2 * 0.45), (0, 0, -L2 * 0.94)], [0.040, 0.037, 0.026], FRAC, lati=8, liscia=2)
        p.tubo([(0, 0, -L2 * 0.91), (0, 0, -L2)], [0.0245, 0.023], CAMICIA, lati=8)
    return p


# ---------- sedia, gambe, leggio ----------
def sedia(p, alta=0.0, schienale=True):
    p.scatola((0, 0.025, 0.447 + alta), (0.40, 0.38, 0.030), LEGNO_SEDIA, lucido=True)
    p.ellissoide((0, 0.022, 0.462 + alta), (0.185, 0.175, 0.016), SEDUTA, 12, 3)
    for sx in (1, -1):
        p.tubo([(sx * 0.175, -0.140, 0.44 + alta), (sx * 0.190, -0.155 - alta * 0.1, 0.0)], [0.019, 0.015], LEGNO_SEDIA, lati=6, lucido=True)
        if schienale:
            p.tubo([(sx * 0.180, 0.265, 0.0), (sx * 0.170, 0.200, 0.45 + alta), (sx * 0.165, 0.232, 0.72 + alta), (sx * 0.160, 0.255, 0.90 + alta)],
                   [0.015, 0.020, 0.017, 0.014], LEGNO_SEDIA, lati=6, lucido=True, liscia=2)
        else:
            p.tubo([(sx * 0.175, 0.19, 0.44 + alta), (sx * 0.190, 0.23, 0.0)], [0.019, 0.015], LEGNO_SEDIA, lati=6, lucido=True)
    if schienale:
        for z, y in ((0.745, 0.236), (0.865, 0.251)):
            p.tubo([(-0.163, y, z + alta), (0, y + 0.028, z + alta), (0.163, y, z + alta)], 0.024, LEGNO_SEDIA, lati=6, lucido=True,
                   liscia=3, schiaccia=0.35, asse=(0, 0, 1))
    if alta:                                            # sgabello alto: traverse per i piedi
        for y in (-0.152, 0.215):
            p.tubo([(-0.184, y, 0.24), (0.184, y, 0.24)], 0.011, LEGNO_SEDIA, lati=6, lucido=True)


def gamba(p, anca, ginocchio, caviglia, punta):
    a, g, c = Vector(anca), Vector(ginocchio), Vector(caviglia)
    p.tubo([a, a.lerp(g, 0.5), g], [0.078, 0.068, 0.054], PANTALONI, lati=9, liscia=2)
    p.ellissoide(g, (0.054, 0.054, 0.054), PANTALONI, 9, 5)
    p.tubo([g, g.lerp(c, 0.35), g.lerp(c, 0.75), c], [0.054, 0.051, 0.040, 0.042], PANTALONI, lati=9, liscia=2)
    p.tubo([c + V(0, 0, 0.012), c + V(0, 0, -0.045)], [0.031, 0.031], SATIN, lati=7)                      # calza
    t = Vector(punta)
    base_z = t.z - 0.030
    dr = (t - V(c.x, c.y, t.z)).normalized()
    tallone = V(c.x, c.y, base_z + 0.036) - dr * 0.050
    p.tubo([tallone, tallone + dr * 0.035, V(c.x, c.y, base_z + 0.042) + dr * 0.045, t - dr * 0.035, t], [0.028, 0.044, 0.047, 0.040, 0.020],
           SCARPE, lati=9, liscia=2, lucido=True, schiaccia=0.66, asse=dr.cross(V(0, 0, 1)))


def base_seduto():
    p = Parte(); sedia(p)
    p.ellissoide((0, 0.035, 0.535), (0.150, 0.115, 0.070), PANTALONI, 14, 6)
    gamba(p, (0.082, 0.030, 0.536), (0.135, -0.345, 0.532), (0.140, -0.372, 0.095), (0.185, -0.495, 0.030))
    gamba(p, (-0.082, 0.030, 0.536), (-0.125, -0.330, 0.530), (-0.128, -0.270, 0.098), (-0.158, -0.385, 0.030))
    return p


def base_violoncello():                                 # ginocchia aperte attorno allo strumento
    p = Parte(); sedia(p)
    p.ellissoide((0, 0.035, 0.535), (0.150, 0.115, 0.070), PANTALONI, 14, 6)
    gamba(p, (0.085, 0.030, 0.536), (0.285, -0.285, 0.525), (0.305, -0.300, 0.095), (0.365, -0.415, 0.030))
    gamba(p, (-0.085, 0.030, 0.536), (-0.285, -0.270, 0.525), (-0.320, -0.215, 0.095), (-0.385, -0.320, 0.030))
    return p


ALZO_BASSO = 0.19


def base_contrabbasso():                                # sgabello alto, un piede sulla traversa
    p = Parte(); sedia(p, ALZO_BASSO, schienale=False)
    h = ALZO_BASSO
    p.ellissoide((0, 0.035, 0.535 + h), (0.150, 0.115, 0.070), PANTALONI, 14, 6)
    gamba(p, (0.085, 0.030, 0.536 + h), (0.340, -0.200, 0.640), (0.330, -0.135, 0.320), (0.390, -0.245, 0.282))     # piede sinistro sulla traversa
    gamba(p, (-0.085, 0.030, 0.536 + h), (-0.315, -0.190, 0.545), (-0.345, -0.205, 0.098), (-0.400, -0.320, 0.030))
    return p


def leggio(altezza):
    p = Parte()
    p.tubo([V(0, 0, 0.06), V(0, 0, altezza - 0.07)], 0.010, METALLO, lati=6, lucido=True)
    for k in range(3):
        a = math.radians(90 + k * 120)
        p.tubo([V(0, 0, 0.16), V(math.cos(a) * 0.19, math.sin(a) * 0.19, 0.008)], 0.007, METALLO, lati=4, lucido=True)
    incl = Matrix.Rotation(math.radians(-24), 3, 'X')    # piano inclinato verso il musicista (+Y)
    centro = V(0, 0, altezza)
    p.scatola(centro, (0.40, 0.008, 0.27), METALLO, incl, True)
    p.scatola(centro + incl @ V(0, 0.016, -0.140), (0.40, 0.035, 0.008), METALLO, incl, True)
    for sx in (1, -1):                                    # spartito: due pagine con righi e note
        p.scatola(centro + incl @ V(sx * 0.092, 0.006, 0.004), (0.178, 0.002, 0.244), CARTA, incl)
        for r in range(5):
            z = 0.092 - r * 0.046
            piano = lambda x, zz, w, hh: p.aggiungi([centro + incl @ V(x + dx * w / 2, 0.0076, zz + dz * hh / 2) for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                                                     [[0, 1, 2, 3]], INCHIOSTRO)
            piano(sx * 0.095, z, 0.154, 0.0022); piano(sx * 0.095, z - 0.010, 0.154, 0.0022)
            for nota in range(4):
                piano(sx * 0.095 - 0.052 + nota * 0.035 + (r % 3) * 0.004, z - ((nota * 3 + r) % 5) * 0.0036, 0.0085, 0.0062)
    return p
