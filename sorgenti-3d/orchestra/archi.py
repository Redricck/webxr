# Gli archi: violino, viola, violoncello, contrabbasso (stessa costruzione, misure diverse), braccio sinistro,
# mano destra con l'archetto. Si usa da costruisci.py dopo figura.py.

AMBRA, ROSSO_LEGNO, FILETTO = lineare(0xc06a22), lineare(0x5e2410), lineare(0x1a0c06)
ACERO, EBANO, CORDA = lineare(0xd9b07a), lineare(0x121012), lineare(0xd8d8de)
CRINE, LEGNO_ARCO = lineare(0xe9e2cc), lineare(0x5a1f0e)

PROFILO = [(0.0, 0.004), (0.006, 0.042), (0.020, 0.072), (0.045, 0.095), (0.080, 0.104), (0.115, 0.096), (0.137, 0.084),
           (0.141, 0.083), (0.147, 0.064), (0.165, 0.055), (0.188, 0.053), (0.208, 0.058), (0.219, 0.071), (0.223, 0.077),
           (0.245, 0.083), (0.275, 0.084), (0.305, 0.078), (0.330, 0.063), (0.347, 0.042), (0.356, 0.004)]


class Strumento:
    """Strumento ad arco nel suo sistema di riferimento: u lungo lo strumento (dal fondo al riccio),
    v verso la corda piu' acuta, w sopra la tavola. Misure in "unita' violino", moltiplicate per `scala`."""

    def __init__(self, fondo, u, normale, v_acuta, scala=1.0, spessore=1.0, spalle=1.0, tinta=1.0):
        self.E = Vector(fondo)
        self.U = Vector(u).normalized()
        w = Vector(normale); self.W = (w - self.U * w.dot(self.U)).normalized()
        v = self.U.cross(self.W)
        self.Vv = v if v.dot(Vector(v_acuta)) > 0 else -v
        self.s, self.h, self.spalle, self.tinta = scala, spessore, spalle, tinta
        self.M = Matrix((self.U, self.Vv, self.W)).transposed()

    def p(self, u, v, w):
        return self.E + (self.U * u + self.Vv * v + self.W * w * 1.0) * self.s

    def pw(self, u, v, w):
        """come p, ma w e' moltiplicato per lo spessore della cassa."""
        return self.p(u, v, w * self.h)

    def larghezza(self, u):
        l = max(0.004, interpola(PROFILO, u)[0])
        if u > 0.215:                                    # spalle spioventi (contrabbasso)
            l *= 1 - (1 - self.spalle) * min(1.0, (u - 0.215) / 0.10)
        return l

    @staticmethod
    def quota(v, hw):
        return 0.016 + 0.013 * max(0.0, 1 - (v / hw) ** 2) ** 0.8

    def colore_legno(self, c):
        return (c[0] * self.tinta, c[1] * self.tinta, c[2] * self.tinta, 1.0)

    def disegna(self, p, mentoniera=False, puntale=0.0):
        S = self.s
        us = sorted(set([r[0] for r in PROFILO] + [i * 0.356 / 14 for i in range(15)]))
        colonne = [-1.0, -0.93, -0.875, -0.55, -0.2, 0.2, 0.55, 0.875, 0.93, 1.0]
        nc = len(colonne)
        for segno, scuro in ((1, 1.0), (-1, 0.72)):          # tavola (sopra) e fondo (sotto)
            punti, facce, tags = [], [], []
            for u in us:
                hw = self.larghezza(u)
                for c in colonne:
                    punti.append(self.pw(u, c * hw, segno * self.quota(c * hw, hw)))
            for k in range(len(us) - 1):
                for i in range(nc - 1):
                    f = [k * nc + i, k * nc + i + 1, (k + 1) * nc + i + 1, (k + 1) * nc + i]
                    facce.append(f)
                    tags.append(i in (1, nc - 3))

            def colore(pt, n, tags=tags, scuro=scuro):
                if tags[n]:
                    return FILETTO
                d = (pt - self.E) / S
                u, v = d.dot(self.U), d.dot(self.Vv)
                hw = self.larghezza(u)
                bordo = max(abs(v / hw) ** 2.2, (abs(u - 0.175) / 0.18) ** 3)      # sfumatura "sunburst"
                fiamma = 0.5 + 0.5 * math.sin(u * 520 + abs(v) * 160)              # venatura dell'acero
                c = mescola(AMBRA, ROSSO_LEGNO, bordo * 0.95 + fiamma * 0.12)
                return self.colore_legno((c[0] * scuro, c[1] * scuro, c[2] * scuro, 1.0))
            p.aggiungi(punti, facce, colore, lucido=True)
        for lato in (1, -1):                                   # fasce
            punti, facce = [], []
            for u in us:
                hw = self.larghezza(u)
                punti += [self.pw(u, lato * hw, 0.016), self.pw(u, lato * hw, -0.016)]
            for k in range(len(us) - 1):
                facce.append([2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1])
            p.aggiungi(punti, facce, self.colore_legno(ROSSO_LEGNO), lucido=True)
        for s in (1, -1):                                      # effe
            linea = [(0.134, 0.047), (0.141, 0.040), (0.162, 0.036), (0.183, 0.029), (0.192, 0.022)]
            pts = [self.pw(u, s * v, self.quota(v, self.larghezza(u)) + 0.0007) for u, v in linea]
            p.tubo(pts, [x * S for x in (0.0032, 0.0017, 0.0016, 0.0017, 0.0032)], FILETTO, lati=3)
        k = (self.h - 1)                                       # quanto si alzano le parti sopra la tavola
        q = lambda u, v, w: self.p(u, v, w + 0.029 * k)
        p.tubo([self.p(0.345, 0, 0.012), q(0.43, 0, 0.022), q(0.50, 0, 0.026)], [x * S for x in (0.017, 0.012, 0.012)], self.colore_legno(ROSSO_LEGNO), lati=7, liscia=2, lucido=True)
        anelli = []
        for u, hw, w in ((0.222, 0.0215, 0.046), (0.35, 0.017, 0.0415), (0.497, 0.012, 0.038)):
            anelli.append([q(u, -hw, w - 0.006), q(u, hw, w - 0.006), q(u, hw, w), q(u, 0, w + 0.0035), q(u, -hw, w)])
        p.anelli(anelli, EBANO, lucido=True)
        p.tubo([q(0.498, 0, 0.026), q(0.525, 0, 0.022), q(0.550, 0, 0.015)], [x * S for x in (0.014, 0.013, 0.010)], self.colore_legno(ROSSO_LEGNO), lati=6, lucido=True, schiaccia=0.8)
        for i, (u, s) in enumerate(((0.507, 1), (0.518, -1), (0.529, 1), (0.540, -1))):
            w = 0.022 - i * 0.0015
            p.tubo([q(u, s * 0.008, w), q(u, s * 0.032, w)], 0.0028 * S, EBANO, lati=4, lucido=True)
            p.ellissoide(q(u, s * 0.036, w), (0.006 * S, 0.0045 * S, 0.0085 * S), EBANO, 6, 3, True, self.M)
        spirale = []
        for i in range(14):
            a = i / 13 * math.pi * 2.9
            r = 0.019 * (1 - i / 13 * 0.78)
            spirale.append(q(0.563 - r * math.cos(a) * 0.9, 0, 0.006 - r * math.sin(a)))
        p.tubo(spirale, [0.0085 * (1 - i / 13 * 0.6) * S for i in range(14)], self.colore_legno(ROSSO_LEGNO), lati=5, lucido=True, schiaccia=1.25)
        alto = 0.057
        ponte = ((-0.022, 0.028), (0.022, 0.028), (0.017, 0.050), (0, alto), (-0.017, 0.050))
        p.anelli([[q(u, v, w) if w > 0.03 else self.pw(u, v, w) for v, w in ponte] for u in (0.163, 0.167)], ACERO)
        p.anelli([[q(u, -hw, w - 0.004), q(u, hw, w - 0.004), q(u, hw * 0.8, w), q(u, -hw * 0.8, w)]
                  for u, hw, w in ((0.012, 0.007, 0.030), (0.06, 0.012, 0.040), (0.115, 0.019, 0.045))], EBANO, lucido=True)
        if mentoniera:
            p.ellissoide(self.p(0.038, -0.047, 0.035), (0.031 * S, 0.033 * S, 0.0075 * S), EBANO, 10, 4, True, self.M)
        for i, s in enumerate((-1.5, -0.5, 0.5, 1.5)):       # corde
            wb = 0.0575 - abs(s) * 0.0022
            p.tubo([q(0.112, s * 0.0085, 0.0465), q(0.165, s * 0.0092, wb), q(0.497, s * 0.0052, 0.0425), q(0.515 + i * 0.008, s * 0.003, 0.030)],
                   0.00065 * min(S, 2.2), CORDA, lati=3, lucido=True)
        if puntale:                                            # puntale fino a terra
            p.ellissoide(self.E, (0.012, 0.012, 0.012), EBANO, 6, 3, True)
            p.tubo([self.E, self.E - self.U * (self.E.z / self.U.z)], [0.008, 0.003], CORDA, lati=6, lucido=True)

    def quota_corde(self, u):
        """w (unita' violino) delle corde sopra u: dove il crine le tocca."""
        return 0.0575 - (u - 0.165) * 0.045 + 0.029 * (self.h - 1) + 0.002


def mano_sinistra(p, st, u0, lato, passo=0.019):
    """Mano che abbraccia il manico alla quota u0. lato = +1 o -1: da che parte (in v) arriva la mano."""
    S = st.s
    k = 0.029 * (st.h - 1)
    hw = 0.012 + max(0.0, 0.497 - u0) * 0.036             # semi-larghezza della tastiera in u0
    corde = 0.040 + k
    P = lambda du, v, w: st.p(u0, 0, k) + st.U * du + st.Vv * v + st.W * (w - k) * S   # v in metri, w in unita' violino
    mezzo = hw * S
    for i in range(4):
        du = passo * (1.8 - i)                             # indice verso il riccio, mignolo verso la cassa
        r = 0.0086 - i * 0.0004
        dito(p, [P(du - 0.003, lato * (mezzo + 0.012), 0.004 + k), P(du, lato * (mezzo + 0.019), 0.030 + k),
                 P(du, lato * (mezzo + 0.006), corde + 0.012 / S), P(du - 0.005, lato * (mezzo * 0.15) - lato * i * 0.002, corde + 0.004 / S)], r)
    dito(p, [P(0.002, lato * 0.014, -0.004 + k - 0.018 / S), P(0.026, -lato * (mezzo + 0.004), 0.004 + k - 0.006 / S),
             P(0.040, -lato * (mezzo + 0.009), 0.022 + k)], 0.0105)
    polso = P(-0.030, lato * (mezzo + 0.026), 0.018 + k - 0.058 / S)
    palmo(p, [polso, P(-0.008, lato * (mezzo + 0.022), 0.012 + k - 0.016 / S), P(0.014, lato * (mezzo + 0.014), 0.006 + k)], asse=st.U)
    return polso


def arco(contatto, verso, su, polso_da_tallone, lunghezza, s0):
    """Archetto + mano destra. verso = dal punto di contatto verso il tallone; su = dalla bacchetta, lontano dalle corde."""
    p = Parte()
    tallone = contatto + verso * s0
    d = -verso
    su = (su - d * su.dot(d)).normalized()
    lato = d.cross(su).normalized()
    a = lambda s, h=0.0, l=0.0: tallone + d * s + su * h + lato * l
    L = lunghezza
    p.anelli([[a(s, 0.0004, -0.0042), a(s, 0.0004, 0.0042), a(s, -0.0004, 0.0042), a(s, -0.0004, -0.0042)] for s in (0.005, L)], CRINE)
    p.tubo([a(-0.055, 0.017), a(L * 0.2, 0.014), a(L * 0.57, 0.010), a(L * 0.86, 0.012), a(L - 0.002, 0.017)], [0.0046, 0.0042, 0.0034, 0.0028, 0.0024],
           LEGNO_ARCO, lati=5, liscia=2, lucido=True)
    p.anelli([[a(s, h, l) for h, l in ((0.0, -0.0055), (0.016, -0.0055), (0.016, 0.0055), (0.0, 0.0055))] for s in (-0.022, 0.014)], EBANO, lucido=True)
    p.tubo([a(-0.062, 0.017), a(-0.046, 0.017)], 0.0056, CORDA, lati=6, lucido=True)
    p.anelli([[a(L - 0.002, 0.019, -0.004), a(L - 0.002, 0.019, 0.004), a(L - 0.002, -0.001, 0.0045), a(L - 0.002, -0.001, -0.0045)],
              [a(L + 0.012, 0.015, -0.001), a(L + 0.012, 0.015, 0.001), a(L + 0.004, 0.000, 0.002), a(L + 0.004, 0.000, -0.002)]], CAMICIA, True)
    polso = tallone + polso_da_tallone
    nocche = a(0.012, 0.044)
    palmo(p, [polso, polso.lerp(nocche, 0.55), nocche], 0.028, d)
    fuori = lato if lato.dot(nocche - polso) > 0 else -lato
    for i, s in enumerate((-0.026, -0.005, 0.016, 0.037)):
        n = nocche + d * (s - 0.006)
        dito(p, [n, a(s, 0.037) + fuori * 0.018, a(s + 0.002, 0.016) + fuori * 0.017, a(s + 0.003, -0.002) + fuori * 0.010], 0.0083 - (0.0012 if i == 0 else 0))
    dito(p, [polso.lerp(nocche, 0.35) - fuori * 0.012, a(0.006, 0.012) - fuori * 0.020, a(0.020, 0.010) - fuori * 0.006], 0.0105)
    return p


def rotazione(z=0.0, y=0.0, x=0.0):
    return Matrix.Rotation(math.radians(z), 4, 'Z') @ Matrix.Rotation(math.radians(y), 4, 'Y') @ Matrix.Rotation(math.radians(x), 4, 'X')


def violino_in_posa(scala):
    """Violino (scala 1) o viola (1.12) appoggiati sulla spalla sinistra."""
    U = V(0.55, -0.83, 0.015).normalized()
    v0 = U.cross(V(0, 0, 1)).normalized()                  # destra dello strumento
    z0 = v0.cross(U).normalized()
    r = math.radians(24)
    vv = v0 * math.cos(r) - z0 * math.sin(r)
    ww = z0 * math.cos(r) + v0 * math.sin(r)
    fondo = V(0.050, -0.078, 1.128)
    return Strumento(fondo, U, ww, vv, scala)


def arco_violino_dati(scala):
    st = violino_in_posa(scala)
    uc = 0.196
    contatto = st.p(uc, 0, st.quota_corde(uc))
    verso = st.Vv.copy()
    return dict(st=st, contatto=contatto, verso=verso, su=st.U * -0.30 + st.W, polso=verso * 0.058 + V(-0.012, 0.040, 0.034),
                polo=V(-1.0, 0.25, -0.55), asse=st.U, lunghezza=0.60, s0=0.31, sMin=0.12, sMax=0.50)


def busto_violino(scala):
    st = violino_in_posa(scala)
    rot = rotazione(22, 13, 7)
    p = Parte()
    giacca(p); collo(p, rot)
    st.disegna(p, mentoniera=True)
    polso = mano_sinistra(p, st, 0.447 if scala == 1 else 0.425, 1)   # lato +1: mano sinistra vera (con -1 usciva speculare)
    braccio(p, SPALLA_SX, V(0.262, -0.205, 0.845), polso)
    return p, rot


def violoncello_in_posa():
    return Strumento((-0.035, -0.455, 0.275), (0.155, 0.33, 0.93), (0.0, -1.0, 0.2), (1, 0, 0), scala=2.12, spessore=1.55)


def arco_violoncello_dati():
    st = violoncello_in_posa()
    uc = 0.197
    contatto = st.p(uc, 0, st.quota_corde(uc))
    verso = V(-1.0, 0.04, -0.06).normalized()
    return dict(st=st, contatto=contatto, verso=verso, su=st.W * 0.7 + st.U * 0.7, polso=V(0.012, 0.075, 0.062),
                polo=V(-1.0, 0.35, -0.35), asse=st.U, lunghezza=0.55, s0=0.22, sMin=0.07, sMax=0.34)


def busto_violoncello():
    st = violoncello_in_posa()
    rot = rotazione(-10, -6, 12)
    p = Parte()
    giacca(p); collo(p, rot)
    st.disegna(p, puntale=1)
    polso = mano_sinistra(p, st, 0.455, 1, 0.024)
    braccio(p, SPALLA_SX, V(0.355, -0.075, 0.900), polso)
    return p, rot


def contrabbasso_in_posa():
    return Strumento((-0.045, -0.415, 0.250), (0.135, 0.215, 0.967), (-0.12, -1.0, 0.2), (1, 0, 0), scala=2.95, spessore=1.5, spalle=0.74, tinta=0.82)


def arco_contrabbasso_dati():
    st = contrabbasso_in_posa()
    uc = 0.197
    contatto = st.p(uc, 0, st.quota_corde(uc))
    verso = V(-1.0, 0.05, -0.03).normalized()
    return dict(st=st, contatto=contatto, verso=verso, su=st.W * 0.7 + st.U * 0.7, polso=V(0.012, 0.075, 0.062),
                polo=V(-1.0, 0.35, -0.3), asse=st.U, lunghezza=0.50, s0=0.18, sMin=0.07, sMax=0.28)


def busto_contrabbasso():
    st = contrabbasso_in_posa()
    rot = rotazione(-14, -8, 8)
    h = V(0, 0, ALZO_BASSO)
    p = Parte()
    giacca(p, code=False); collo(p, rot)
    p.trasforma(Matrix.Translation(h))
    st.disegna(p, puntale=1)
    polso = mano_sinistra(p, st, 0.455, 1, 0.027)
    braccio(p, SPALLA_SX + h, V(0.415, -0.095, 1.145), polso)
    return p, rot
