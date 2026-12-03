# Fiati: flauto traverso e corno. Strumento e braccia fanno parte del busto. Si usa da costruisci.py dopo archi.py.

ARGENTO, ARGENTO_SCURO = lineare(0xd4d8de), lineare(0x8d939c)
OTTONE, OTTONE_SCURO = lineare(0xdcae3c), lineare(0x8a6418)


def busto_flauto():
    rot = rotazione(-14, -9, 3)
    p = Parte()
    giacca(p); collo(p, rot)
    centro = COLLO + rot @ V(0, 0, 0.093)
    bocca = centro + rot @ V(0, -0.098, -0.056)               # appena sotto le labbra
    d = V(-1.0, -0.20, -0.17).normalized()                    # il flauto va verso la destra del musicista
    f = lambda s: bocca + d * s
    p.tubo([f(-0.085), f(0.585)], 0.0100, ARGENTO, lati=8, lucido=True)
    for s in (-0.088, -0.06, 0.16, 0.40, 0.585):              # anelli
        p.tubo([f(s - 0.004), f(s + 0.004)], 0.0118, ARGENTO_SCURO, lati=8, lucido=True)
    p.ellissoide(f(0.0) + V(0, 0.004, 0.009), (0.020, 0.012, 0.006), ARGENTO_SCURO, 8, 4, True)
    for i in range(11):                                       # chiavi
        s = 0.19 + i * 0.033
        p.ellissoide(f(s) + V(0, 0, 0.0115), (0.0085, 0.0085, 0.0035), ARGENTO, 8, 3, True)
    p.tubo([f(0.19) + V(0, 0.012, 0.004), f(0.54) + V(0, 0.012, 0.004)], 0.0018, ARGENTO_SCURO, lati=4, lucido=True)
    # sinistra (vicina alla bocca): palmo dietro il tubo, dita sopra; destra (lontana): da sotto
    for s0, spalla, gomito, polso_off, davanti_dita in (
            (0.215, SPALLA_SX, V(0.075, -0.255, 0.945), V(0.020, 0.046, -0.048), -1),
            (0.425, SPALLA_DX, V(-0.405, -0.075, 0.930), V(-0.040, 0.052, -0.046), -1)):
        base = f(s0)
        polso = base + polso_off
        for i in range(4):
            q = f(s0 - 0.036 + i * 0.025)
            dito(p, [q + V(0, 0.026, -0.012), q + V(0, 0.016, 0.019), q + V(0, -0.004, 0.022), q + V(0, -0.016, 0.012)], 0.0082)
        dito(p, [base + V(0, 0.028, -0.022), base + V(-0.008, 0.004, -0.020), base + V(-0.014, -0.008, -0.013)], 0.0102)
        palmo(p, [polso, polso.lerp(base + V(0, 0.028, -0.012), 0.55), base + V(0, 0.026, -0.008)], 0.030, d)
        braccio(p, spalla, gomito, polso)
    return p, rot


def busto_corno():
    rot = rotazione(0, 0, 3)
    p = Parte()
    giacca(p); collo(p, rot)
    centro = COLLO + rot @ V(0, 0, 0.093)
    bocca = centro + rot @ V(0, -0.096, -0.052)
    C = V(-0.035, -0.235, 0.855)                              # centro delle volute, in grembo
    A, B = V(1, 0.06, 0).normalized(), V(0, -0.16, 1).normalized()

    def voluta(r, scost, spess, a0=0.0, a1=2 * math.pi, n=22):
        pts = [C + A * math.cos(a0 + (a1 - a0) * i / n) * r + B * math.sin(a0 + (a1 - a0) * i / n) * r + A.cross(B) * scost for i in range(n + 1)]
        p.tubo(pts, spess, OTTONE, lati=6, lucido=True, tappi=(False, False))
    voluta(0.165, 0.000, 0.0125)
    voluta(0.135, 0.028, 0.0095)
    voluta(0.108, -0.024, 0.0085)
    # canneggio dal bocchino alle volute
    inizio = C + A * 0.05 + B * 0.163
    p.tubo([bocca, bocca + V(0.012, -0.045, -0.025), V(0.075, -0.235, 1.085), inizio], [0.0045, 0.0055, 0.0075, 0.0095], OTTONE, lati=6, liscia=4, lucido=True)
    p.tubo([bocca, bocca + V(0.002, -0.012, -0.006)], [0.0095, 0.0055], ARGENTO, lati=8, lucido=True)
    # pistoni a leva sotto la mano sinistra
    for i in range(3):
        q = C + A * (0.005 + i * 0.030) + B * 0.015
        p.tubo([q + V(0, 0.015, -0.05), q + V(0, -0.015, 0.045)], 0.0115, OTTONE, lati=8, lucido=True)
        p.ellissoide(q + V(0.0, -0.030, 0.050), (0.011, 0.008, 0.004), ARGENTO, 8, 3, True)
    p.tubo([C + A * -0.14 + B * -0.02, C + A * 0.14 + B * 0.02], 0.007, OTTONE, lati=6, lucido=True)
    # campana: parte dalle volute e si apre indietro, verso destra e in basso; doppia parete, cosi' si vede anche dentro
    via = [C + B * -0.163 + A * 0.04, V(-0.180, -0.230, 0.700), V(-0.285, -0.135, 0.690), V(-0.335, -0.010, 0.670), V(-0.350, 0.085, 0.640)]
    raggi = [0.0135, 0.022, 0.036, 0.070, 0.150]
    pts, rr = catmull(via, raggi, 4)
    p.tubo(pts, rr, OTTONE, lati=16, lucido=True, tappi=(False, False))
    p.tubo(pts, [max(0.004, r - 0.005) for r in rr], OTTONE_SCURO, lati=16, lucido=True, tappi=(False, False))
    fine = (pts[-1] - pts[-2]).normalized()
    cerchio = []
    a = (V(0, 0, 1) - fine * fine.z).normalized(); b = fine.cross(a)
    for i in range(17):
        cerchio.append(pts[-1] + a * math.cos(i / 16 * 2 * math.pi) * 0.149 + b * math.sin(i / 16 * 2 * math.pi) * 0.149)
    p.tubo(cerchio, 0.005, OTTONE, lati=5, lucido=True, tappi=(False, False))
    # mano sinistra sui pistoni
    q = C + A * 0.035 + B * 0.015
    polso = q + V(0.088, 0.000, -0.012)
    for i in range(3):
        k = C + A * (0.005 + i * 0.030) + B * 0.015 + V(0, -0.030, 0.057)
        dito(p, [q + V(0.055, -0.025, 0.030 - i * 0.012), k + V(0.018, -0.006, 0.010), k], 0.0084)
    dito(p, [polso + V(-0.025, 0.005, -0.010), q + V(0.020, 0.010, -0.040), q + V(-0.015, 0.000, -0.045)], 0.0102)
    palmo(p, [polso, polso.lerp(q + V(0.045, -0.022, 0.022), 0.6), q + V(0.050, -0.030, 0.025)], 0.030)
    braccio(p, SPALLA_SX, V(0.290, -0.060, 0.850), polso)
    # mano destra dentro la campana
    polso = V(-0.372, 0.105, 0.600)
    palmo(p, [polso, V(-0.355, 0.055, 0.615), V(-0.325, 0.010, 0.630)], 0.030)
    braccio(p, SPALLA_DX, V(-0.335, 0.125, 0.835), polso)
    return p, rot
