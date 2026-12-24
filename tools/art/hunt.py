"""Охота: души игроков, кристаллы, кулак Картографа, портал."""
from paint import *
from heroes import fill
from beyond import ring, stars, goldline, ROBE, RSH, GOLD
from places import grass_foot

SOULS = ['#f0a93a', '#3fa7c4', '#d9506a', '#7cb651', '#a67be0']
GEMS = [('#8a5fd0', '#2f1a5a'), ('#2fa6a0', '#0f3a4a'), ('#e08a2c', '#6a1f2a'), ('#d8486e', '#4a1040'), ('#5fae4a', '#173f38')]


def soul(i):
    """Душа: язычок света с глазами. Её видят только свои."""
    P = Paint(110, 130, 2.6, 500 + i); c = SOULS[i]; r = P.rng
    b = [(54, 122, 1), (34, 106), (20, 82), (20, 58), (34, 38), (44, 24), (42, 6, 1), (62, 22), (80, 42), (90, 64), (86, 90), (72, 108)]
    m, s = fill(P, b, c, 34, '#5a2a5a', ((.5, .22), (.78, .24)), line=2.6, k=.55)
    q = [(54, 108), (38, 92), (32, 72), (42, 54), (54, 40), (68, 56), (76, 74), (70, 94)]; P.lift(P.warp(P.shape(q), 3), .7); P.wash(P.shape(q), '#fff2c0', .25, edge=0)
    for x in (43, 66): e = P.shape([(x - 5, 68), (x, 59), (x + 5, 68), (x, 78)]); P.a = np.maximum(P.a, e[..., None] * absorb('#17131f')); P.lift(P.shape(ring(x + 1.4, 64, 1.8, 8)), 1)
    for (x, y, z) in ((16, 100, 5), (96, 104, 4), (90, 20, 4)): P.dabs([(x, y)], z, c, .7, base=True)
    return P


def crystal(i):
    P = Paint(130, 130, 2.8, 520 + i); c, d = GEMS[i]; r = P.rng; G = 118
    specs = [(38, 58, 13, -.42), (94, 62, 12, .40), (66, 100, 19, .03 * (i - 2)), (52, 40, 9, -.12), (84, 38, 8, .22)]
    for x, h, w, a in specs:
        ca, sa = math.cos(a), math.sin(a); pt = lambda u, v, s=0: (x + u * ca + v * sa, G - (v * ca - u * sa), s); h *= 1 + (r.random() - .5) * .16; k = .72 + r.random() * .06; o = w * (r.random() - .5) * .5
        pts = [pt(-w * .8, 0), pt(-w, h * k, 1), pt(o, h, 1), pt(w, h * (k - .06), 1), pt(w * .85, 0), pt(0, -4)]
        m, s = fill(P, pts, c, w, d, ((.45, .35), (.7, .4)), line=2.5, n=4, k=.95)
        for q, col, kk in (([pt(-w, h * k, 1), pt(o, h, 1), pt(-w * .15, h * (k - .12), 1)], '#fff6d8', None), ([pt(-w * .15, h * (k - .12), 1), pt(w, h * (k - .06), 1), pt(w * .85, 0, 1), pt(w * .1, 0, 1)], d, .5)):
            z = P.shape(q, 3) * m
            if kk is None: P.lift(P.warp(z, .6), .62)
            else: P.wash(z, col, kk, edge=.3, warp=.5)
        P.line([pt(-w * .15, h * (k - .12))[:2], pt(w * .1, 0)[:2]], 1.6); P.line([pt(-w, h * k)[:2], pt(-w * .15, h * (k - .12))[:2], pt(w, h * (k - .06))[:2]], 1.7, curve=False); P.line([pt(-w * .15, h * (k - .12))[:2], pt(o, h)[:2]], 1.4)
    for x, s in ((26, 9), (104, 8), (66, 11)):
        b = [(x + math.cos(t) * s * 1.2 * (1 + (r.random() - .5) * .3), G + 1 + math.sin(t) * s * .7) for t in np.linspace(0, 6.283, 8)[:-1]]; m, sh = fill(P, b, '#8f8578', s, '#3e3f58', line=1.8)
    grass_foot(P, 10, 122, G + 7, 26); return P


def fist(w=300, h=600):
    """Кулак падает сверху; рукав тает в воздухе."""
    P = Paint(w, h, 2, 541); col, sh = '#4a4f86', '#120f26'; cx = 150
    sl = [(cx - 62, 420), (cx - 74, 300), (cx - 86, 160), (cx - 96, 0), (cx + 96, 0), (cx + 86, 160), (cx + 72, 300), (cx + 60, 420), (cx, 436)]
    m, s = fill(P, sl, ROBE, 60, RSH, ((.34, .5), (.6, .55)), line=3, k=1.15); stars(P, m, 120); goldline(P, [(cx - 66, 384), (cx, 398), (cx + 64, 384)], 5, m); goldline(P, [(cx - 70, 362), (cx, 376), (cx + 67, 362)], 2, m)
    for f in ([(cx - 30, 400), (cx - 40, 250), (cx - 30, 90)], [(cx + 28, 400), (cx + 36, 240), (cx + 30, 80)]): P.line(f, 2.4, taper=(.1, .4))
    fill(P, [(cx - 70, 440), (cx - 62, 408), (cx - 20, 396), (cx + 30, 398), (cx + 66, 414), (cx + 82, 456), (cx + 80, 520), (cx + 56, 566), (cx, 580), (cx - 54, 570), (cx - 82, 526), (cx - 82, 474)], col, 60, sh, ((.36, .4), (.62, .45)), line=3)
    for i in range(4):
        x = cx - 57 + i * 38; fill(P, [(x - 19, 506), (x - 13, 484), (x + 6, 480), (x + 20, 494), (x + 21, 540), (x + 12, 574), (x - 8, 578), (x - 19, 552)], col, 17, sh, line=2.6); P.line([(x - 13, 522), (x, 528), (x + 14, 520)], 1.8)
    fill(P, [(cx - 78, 462), (cx - 40, 446), (cx + 20, 452), (cx + 46, 470), (cx + 38, 490), (cx - 8, 492), (cx - 56, 498), (cx - 82, 488)], col, 20, sh, line=2.7)
    P.al *= smooth(0, 1, np.clip(P.yy / P.S / 240 + (P.flow - .5) * .5, 0, 1)); return P


def ico_stomp():
    F = fist().rgba(0); P = Paint(130, 130, 3, 551); im = cv2.resize(F[380 * 2:590 * 2], (int(98 * 3), int(210 / 300 * 98 * 3)), interpolation=cv2.INTER_AREA); y, x = 14 * 3, 16 * 3; h, w = im.shape[:2]
    P.al[y:y + h, x:x + w] = im[..., 3]; P.a[y:y + h, x:x + w] = -np.log(np.clip(im[..., :3] / PAPER, .004, 1)) * (im[..., 3:4] > .02)
    for a in (-2.75, -2.35, -.8, -.4): fill(P, [(65 + math.cos(a) * 46 - 3, 92 - math.sin(a) * -8), (65 + math.cos(a) * 62, 104 + math.sin(a) * 14, 1), (65 + math.cos(a) * 46 + 3, 98 - math.sin(a) * -8)], '#c0321f', 4, line=1.6, n=4)
    return P


def ripple():
    """Круг по листу: где-то тут звякнуло."""
    P = Paint(300, 300, 1.6, 561); r = P.rng
    for R, w, k in ((132, 7, 1), (112, 3.4, .7), (92, 2, .5)):
        q = np.array([(150 + math.cos(t) * R * (1 + .02 * math.sin(t * 5)), 150 + math.sin(t) * R * (1 + .02 * math.cos(t * 4))) for t in np.linspace(0, 6.4, 90)], np.float32); s, c = P._ctx(); c.set_line_width(w * 1.2); c.move_to(*map(float, q[0])); [c.line_to(*map(float, z)) for z in q[1:]]; c.stroke(); m = P._arr(s) * k; P.al = np.maximum(P.al, m); P.lines([q], w, '#7a2fb0', taper=(0, 0), wob=.7, dry=.5)
    return P


if __name__ == '__main__':
    preview([soul(i).rgba(3, out=(165, 195)) for i in range(5)] + [crystal(i).rgba(3, out=(195, 195)) for i in range(5)], '/tmp/h1.png', cols=5)
    preview([fist().rgba(3, out=(300, 600)), ico_stomp().rgba(3, out=(260, 260)), ripple().rgba(0, out=(300, 300))], '/tmp/h2.png', cols=3)
