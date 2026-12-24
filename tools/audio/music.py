"""Музыка «Картографа»: вальс для меню, дорога, погоня (в той же сетке), победа и поражение."""
from orchestra import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'audio')
S, W, P = 'Strings/', 'Woodwinds/', 'Percussion/'
harp = Inst(S + 'Harp/*.wav', 0.52, -.25, 1.2); cl = Inst(W + 'Clarinet/susLong/*[!5]_v*.wav', 1.25, .15, .16, att=.02); fl = Inst(W + 'Flute/susvib/*.wav', 1.15, .3, .18, att=.02); ob = Inst(W + 'Oboe/Vib/*.wav', 0.95, -.1, .16, att=.02)
vn = Inst(S + 'Violin Section/susVib/*.wav', 0.4, -.45, .5, 1, att=.16); va = Inst(S + 'Viola Section/susvib/*.wav', 0.36, .1, .5, 1, att=.16); vc = Inst(S + 'Cello Section/susvib/*.wav', 0.42, .4, .5, 1, att=.14)
vcp = Inst(S + 'Cello Section/pizzT/*.wav', 1.0, .35, .7); vap = Inst(S + 'Viola Section/pizz/*.wav', 0.62, .05, .5); vnp = Inst(S + 'Violin Section/Pizz/*.wav', 0.55, -.4, .5); cb = Inst(S + 'Solo Contrabass/Pizz/*.wav', 0.95, .2, .7)
spc = Inst(S + 'Cello Section/spic/*.wav', 0.85, .35, .25); spv = Inst(S + 'Violin Section/Spic/*.wav', 0.75, -.4, .2); trv = Inst(S + 'Violin Section/Trem/*.wav', 0.5, -.4, .4, att=.1); hn = Inst('Brass/F Horn/sus/*.wav', 0.8, -.3, .3, att=.02); tb = Inst('Brass/Tuba/sus/*.wav', 0.7, .3, .3, att=.02)
bs = Inst(W + 'Bassoon/stac/*.wav', 0.6, .2, .2); gl = Inst(P + 'Glock/*.wav', 0.4, .45, 1.6); mar = Inst(P + 'Marimba/*.wav', 0.62, -.15, .6); tim = Drums(1.1)
ALL = dict(harp=harp, cl=cl, fl=fl, ob=ob, vn=vn, va=va, vc=vc, vcp=vcp, vap=vap, vnp=vnp, cb=cb, spc=spc, spv=spv, trv=trv, hn=hn, tb=tb, bs=bs, gl=gl, mar=mar, tim=tim)


def hit(pat, i=0): f = sorted(glob.glob(os.path.join(LIB, P + pat))); x = load(f[i % len(f)]); return x / (np.abs(x).max() + 1e-6) * .5


NT = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}


def mel(s):
    """'d5:2 f5 e5' -> [(midi, доли)]; r — пауза, + диез, - бемоль."""
    out = []; d = 1
    for w in s.split():
        n, _, q = w.partition(':'); d = float(q) if q else 1
        if n == 'r': out.append((None, d)); continue
        a = 1 if '+' in n else -1 if '-' in n else 0; out.append((NT[n[0]] + a + 12 * (int(n[-1]) + 1), d))
    return out


def sing(M, ins, notes, t0, b, vel=.6, tr=0, leg=.96, send=.34, swell=True):
    t = t0; k = len(notes)
    for i, (n, d) in enumerate(notes):
        if n is not None: M.play(ins, n + tr, t, d * b * leg, vel * (1 + (.14 * np.sin(i / 7) if swell else 0)), send)
        t += d * b


CH = {'Dm': (38, 0, 3, 7), 'Gm': (43, 0, 3, 7), 'C': (36, 0, 4, 7), 'F': (41, 0, 4, 7), 'Bb': (34, 0, 4, 7), 'A': (33, 0, 4, 7), 'G': (43, 0, 4, 7), 'D': (38, 0, 4, 7), 'Em': (40, 0, 3, 7), 'Am': (33, 0, 3, 7), 'A7': (33, 0, 4, 10)}


def waltz():
    b = 60 / 104; prog = 'Dm Dm Gm Gm C C F F Bb Bb Gm Gm A A Dm Dm F C Dm Bb F C A A Bb C F Dm Gm A7 Dm Dm'.split(); T = len(prog) * 3 * b; M = Mix(T + 4)
    A = mel('d5:2 f5:1 e5 d5 a4 b-4:2 d5:1 c5 b-4 g4 e4 g4 c5 b-4:2 a4:1 a4:2 c5:1 f5:3 f5:1 d5 b-4 d5:2 c5:1 b-4 a4 g4 b-4:2 g4:1 a4 c+5 e5 g5:2 e5:1 f5 e5 d5 d5:2.6 r:.4')
    B = mel('a5:2 c6:1 b-5 a5 g5 a5:2 f5:1 d5:2 f5:1 a5:2 c6:1 d6 c6 g5 a5:3 e5:1 a5 c+6 d6:2 b-5:1 c6 g5 e5 f5 a5 c6 a5:2 f5:1 g5 b-5 d6 c+6:2 e6:1 d6:3 d6:2.6 r:.4')
    B2 = mel('f4:2 a4:1 g4 f4 e4 f4:2 d4:1 b-3:2 d4:1 f4:2 a4:1 b-4 a4 e4 e4:3 c+4:1 e4 a4 b-4:2 g4:1 e4 e4 c4 a3 f4 a4 f4:2 d4:1 b-3 d4 g4 e4:2 g4:1 f4:3 f4:2.6 r:.4')
    sing(M, cl, A, 0, b, .5); sing(M, fl, B, 48 * b, b, .5); sing(M, cl, B2, 48 * b, b, .36)
    for i, c in enumerate(prog):
        r, *iv = CH[c]; t = i * 3 * b; f = [r + 24 + v for v in iv]; lift = i >= 16
        for k, n in enumerate((r + 12, f[1], f[2], f[0] + 12, f[2], f[1])): M.play(harp, n, t + k * b / 2, b * 1.4, .5 if k == 0 else .34)
        M.play(vcp, r + 12 if r < 38 else r, t, b, .5)
        for k in (1, 2): M.play(vap, f[1], t + k * b, b * .5, .3); M.play(vnp, f[2], t + k * b, b * .5, .28)
        if i >= 8: M.play(va, f[1], t, b * 3, .3); M.play(vc, f[0], t, b * 3, .3)
        if lift: M.play(vn, f[2] + (12 if f[2] < 62 else 0), t, b * 3, .32); M.play(cb, r if r > 33 else r + 12, t, b, .45)
        if i % 4 == 3: M.play(gl, f[0] + 36, t + b, b * 2, .3); M.play(gl, f[2] + 36, t + b * 2, b * 2, .25)
    for k, n in enumerate((62, 65, 69, 74, 77, 81, 86)): M.play(harp, n, 15 * 3 * b + b + k * .07, 2, .4)
    return M.out(.72, T)


BPM = 96; PROG = ('Dm Dm C C G G Dm Dm F C G Dm F C A A ' * 2).split()


def travel():
    b = 60 / BPM; T = len(PROG) * 4 * b; M = Mix(T + 4)
    A = mel('d5:1.5 e5:.5 f5:1 e5 d5:1 a4:2 r:1 c5:1.5 d5:.5 e5:1 g5 e5:3 r:1 b4:1.5 c5:.5 d5:1 g5 d5 b4 g4:2 a4:1 d5 f5 e5 d5:3 r:1')
    B = mel('a5:2 g5:1 f5 g5:1.5 f5:.5 e5:2 d5:1 g5 b5 a5 a5:3 r:1 f5 a5 c6 a5 g5:2 e5:2 c+5:1 e5 a5 g5 e5:3 r:1')
    C = mel('f5:3 a5:1 a5:2 d5:2 e5:3 g5:1 g5:2 c5:2 d5:3 g5:1 b5:2 g5:2 a5:3 f5:1 a5:2 d5:2')
    sing(M, cl, A, 0, b, .42, 0); sing(M, ob, B, 32 * b, b, .42); sing(M, fl, A, 64 * b, b, .44, 12); sing(M, vn, C, 64 * b, b, .34, 0, 1.0); sing(M, fl, B, 96 * b, b, .46); sing(M, cl, B, 96 * b, b, .3, -12)
    sh = [hit('Tamb1-Shake*'), hit('Tamb1-Shake*', 1)]
    for i, c in enumerate(PROG):
        r, *iv = CH[c]; t = i * 4 * b; f = [r + 24 + v for v in iv]; o = (f[0], f[2], f[0] + 12, f[1] + 12, f[2] + 12, f[1] + 12, f[0] + 12, f[2])
        for k, n in enumerate(o): M.play(harp, n, t + k * b / 2, b * 1.2, (.46 if k in (0, 4) else .3))
        M.play(vcp, r + 12, t, b, .48); M.play(vcp, r + 19, t + 2 * b, b, .36); M.play(vcp, r + 12, t + 3.5 * b, b, .3)
        for k in (1, 3): M.play(vap, f[1], t + k * b, .3, .3); M.play(vnp, f[2], t + k * b, .3, .26)
        if i >= 8: M.play(mar, f[0] + 12, t + 1.5 * b, .5, .28); M.play(mar, f[2], t + 2.5 * b, .5, .26)
        if i >= 4: M.play(vc, f[0], t, b * 4, .26); M.play(va, f[2], t, b * 4, .24)
        if i % 8 == 7: [M.play(gl, n, t + 2 * b + k * b / 4, 1.5, .24) for k, n in enumerate((f[0] + 36, f[1] + 36, f[2] + 36, f[0] + 48))]
        for k in range(8): M.put(sh[k % len(sh)], t + k * b / 2 + rng.normal() * .006, .35, .15, .10 if k % 2 else .17)
    return M.out(.66, T)


def danger():
    b = 60 / BPM; T = len(PROG) * 4 * b; M = Mix(T + 4); bd = [hit('BDrumNewhit_v3*'), hit('BDrumNewhit_v5*')]; sn = hit('timpsnare_mf*'); cy = hit('susCymb1-cresc-Median*')
    for i, c in enumerate(PROG):
        r, *iv = CH[c]; t = i * 4 * b; f = [r + 24 + v for v in iv]
        pat = (0, 0, 12, 0, iv[1], 0, 12, iv[2]) if i % 2 == 0 else (0, 0, 12, 0, iv[1], iv[2], 12, 13 if c != 'A' else 10)
        for k in range(8):
            M.play(spc, r + 12 + pat[k], t + k * b / 2, .18, .8 if k in (0, 3, 6) else .5, .22, .006)
            if i % 4 >= 2: M.play(spc, r + 12 + pat[k], t + k * b / 2 + b / 4, .1, .36, .22, .006)
        for k in (0, 1.5, 3): M.play(tim, 50 if c in ('Dm', 'G') else 45 if c in ('A', 'F') else 48, t + k * b, 1, .7 if k == 0 else .42); M.put(bd[k == 0], t + k * b, 0, .25, .9 if k == 0 else .5)
        for k in (1, 2.5, 3.5): M.put(sn, t + k * b, .1, .2, .22)
        M.play(trv, f[1] + 12, t, b * 4, .4); M.play(trv, f[2] + 12, t, b * 4, .36)
        if i % 4 == 0: M.play(hn, r + 24, t, b * 3, .6); M.play(tb, r, t, b * 3, .55)
        if i % 4 == 2: M.play(hn, r + 31, t, b * 1.4, .55); M.play(hn, r + 32 if c in ('G', 'A') else r + 30, t + 1.5 * b, b * 2, .6)
        if i % 8 == 7: M.put(cy, t + 4 * b - 2.2, .2, .3, .5)
        if i % 2: [M.play(spv, f[0] + 24 + v, t + (2 + k * .5) * b, .15, .55, .25) for k, v in enumerate((0, 1, 3, 1))]
    return M.out(.72, T)


def beyond():
    """Сторона картографа: та же сетка и гармония, что в дороге, но разрежённо — стекло, смычки по тарелке, далёкая арфа."""
    b = 60 / BPM; T = len(PROG) * 4 * b; M = Mix(T + 6)
    A = mel('d5:4 r:4 c5:4 e5:4 b4:4 g4:4 a4:6 r:2 a5:4 g5:4 e5:4 d5:4 d5:4 b4:4 a4:6 r:2 f5:4 a5:4 g5:4 e5:4 c+5:4 e5:4 e5:6 r:2')[:26]
    sing(M, fl, A, 0, 2 * b, .26, 0, .98, .8, False)
    for i, c in enumerate(PROG):
        r, *iv = CH[c]; t = i * 4 * b; f = [r + 24 + v for v in iv]
        M.play(vn, f[2] + 12, t, b * 4.2, .26, .8); M.play(va, f[1], t, b * 4.2, .26, .7); M.play(vc, f[0] - 12, t, b * 4.2, .34, .6)
        for k, n in ((0, f[0]), (1.5, f[2]), (3, f[1] + 12)): M.play(harp, n, t + k * b, b * 3, .34, .9, .02)
        if i % 2 == 0: [M.play(gl, n, t + (.5 + k * .75) * b, 2.4, .3, .9, .02) for k, n in enumerate((f[2] + 36, f[0] + 36, f[1] + 36))]
        if i % 4 == 0: M.put(hit('susCymb1-bow-%d*' % (1 + i // 4 % 4)), t, (-.5, .5)[i // 4 % 2], .8, .16)
        if i % 8 == 6: M.put(hit('BellTree*'), t, .4, .9, .07)
    return M.out(.6, T, 1.25)


def win():
    b = 60 / 112; M = Mix(10); t = .05
    for n, s, d in ((62, 0, .75), (62, .75, .25), (66, 1, 1), (69, 2, 1), (74, 3, 3), (71, 6, 1), (73, 7, 1), (74, 8, 4)): M.play(hn, n, t + s * b, d * b, .75); M.play(vn, n + 12, t + s * b, d * b, .6)
    for s, ch in ((0, 'D'), (3, 'G'), (5, 'A'), (8, 'D')):
        r, *iv = CH[ch]; f = [r + 24 + v for v in iv]; [M.play(q, n, t + s * b, (2.6 if s < 8 else 4) * b, .55) for q, n in ((vc, f[0]), (va, f[1]), (vn, f[2] + 12), (tb, r))]; M.play(tim, r + 12, t + s * b, 2, .8)
        [M.play(harp, n, t + s * b + k * .06, 2, .5) for k, n in enumerate((f[0], f[1], f[2], f[0] + 12, f[1] + 12, f[2] + 12, f[0] + 24))]
    [M.play(gl, n, t + 8 * b + k * b / 3, 2, .45) for k, n in enumerate((86, 90, 93, 98))]; M.put(hit('BellTree*'), t + 8 * b, .3, .3, .5); M.put(hit('cymbal-crash1_mf*'), t + 8 * b, 0, .3, .35); return M.out(.8)


def lose():
    b = 60 / 72; M = Mix(9)
    for n, s, d in ((69, 0, 1), (65, 1, 1), (62, 2, 1), (61, 3, 1.4), (57, 4.4, 3)): M.play(cl, n, .05 + s * b, d * b, .55); M.play(bs, n - 12, .05 + s * b, d * b, .4)
    for s, f in ((0, (50, 57, 65)), (2, (46, 53, 62)), (3, (45, 52, 61)), (4.4, (38, 50, 57, 65))): [M.play(vc if n < 55 else va, n, .05 + s * b, 1.8 * b, .4) for n in f]
    M.play(tim, 50, .05 + 4.4 * b, 3, .5); M.put(hit('gongHit_p*'), .05 + 4.4 * b, 0, .3, .5); return M.out(.7)


if __name__ == '__main__':
    print({k: (v.off, len(v.z), round(float(v.norm), 2)) for k, v in ALL.items()}, [round(n, 1) for n in tim.z])
    os.makedirs(OUT, exist_ok=True)
    save(OUT + '/menu.mp3', waltz()); save(OUT + '/travel.mp3', travel()); save(OUT + '/beyond.mp3', beyond()); save(OUT + '/danger.mp3', danger()); save(OUT + '/win.mp3', win()); save(OUT + '/lose.mp3', lose())
