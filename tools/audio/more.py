"""Звуки способностей, законов и ритуалов: те же живые инструменты и фолей."""
from sfx import *
cut = lambda y, s, pts: y[:int(s * SR)] * curve(s, pts)[:len(y[:int(s * SR)])]
roll = lambda: load(sorted(glob.glob(os.path.join(LIB, P + 'Timpani/Rolls/Timpani1*')))[-1])
flap = lambda k=1.0: bf(white(.16), 160, 1500) * curve(.16, [(0, 0), (.3, 1), (1, 0)]) * .9 * k


def rain(sec):
    y = bf(white(sec), 1400, 9000) * .09 + bf(white(sec), 300, 1400) * .07
    for _ in range(int(sec * 34)): d = .012 + r.random() * .03; t = np.arange(int(d * SR)) / SR; f = 900 + r.random() * 2600; b = np.sin(6.283 * f * t * (1 + t * 6)) * np.exp(-t * 130) * (.05 + r.random() * .16); i = int(r.random() * (len(y) - len(b) - 1)); p = r.random(); y[i:i + len(b)] += b[:, None] * np.array([p, 1 - p])
    return y


if __name__ == '__main__':
    mk('bell', 4, lambda M: (M.play(gl, 81, .01, 3, .8), M.play(gl, 88, .01, 2.4, .5), M.put(hit('BrakeDrum1_Hammer_v1*'), .005, 0, .5, .25), M.play(gl, 81, .42, 2.6, .55), M.play(gl, 88, .42, 2, .35)), .7, 1.2)
    mk('roar', 2.2, lambda M: (M.put(glide(tb, 40, 1.3, [(0, -2), (.25, 3), (1, -7)], .95), .02, 0, .3, 1.2), M.play(bs, 38, .03, .9, .9), M.put(cut(roll(), 1.2, [(0, .2), (.3, 1), (1, 0)]), 0, 0, .3, 1.4), M.put(grains(1.1, 80, 90, 1100, .02, .08, 2.2, .7), .15, 0, .2)), .9, .8)
    mk('fly', 1.6, lambda M: ([M.put(flap(1 - i * .12), .02 + i * .24, 0, .2) for i in range(5)], M.put(glide(fl, 74, .7, [(0, -4), (1, 5)], .4), .1, 0, .6, .6)), .6, .6)
    mk('ball', .9, lambda M: (M.put(grains(.3, 60, 1200, 6500, .003, .014, .8), 0, 0, .1), run(M, vnp, (74, 69, 65, 62), .045, .2, .7), M.put(hit('LogDrumLo_MedM_v2*'), .2, 0, .15, .7)), .6, .4)
    mk('clink', 1.4, lambda M: (M.put(cut(hit('Anvil_Hit1_v2*'), 1, [(0, 1), (1, 0)]), .003, 0, .35, .7), M.play(vnp, 88, .01, .2, .9)), .7, .8)
    mk('leap', .9, lambda M: (M.put(glide(trv, 67, .42, [(0, 0), (1, 14)], .7), 0, 0, .25), run(M, vnp, (74, 79, 86), .05, .2, .7), M.put(grains(.12, 20, 500, 4200, .006, .03, .8), .42, 0, .05)), .6, .5)
    mk('dig', 1.6, lambda M: ([M.put(bf(white(.14), 260, 2200) * curve(.14, [(0, 0), (.2, 1), (1, 0)]) * .7, .02 + i * .17, (-1) ** i * .3, .08) for i in range(6)], M.put(grains(1.2, 90, 200, 2400, .01, .05, 1.2), 0, 0, .1), run(M, bs, (41, 43, 41, 43), .17, .12, .5)), .6, .3)
    mk('howl', 3.6, lambda M: (M.put(glide(vc, 57, 2.6, [(0, -5), (.2, 7), (.62, 8), (1, -4)], .8), .02, 0, .8, 1.3), M.put(glide(va, 57, 2.3, [(0, -5), (.25, 11), (.65, 12), (1, 2)], .6), .25, -.3, .9, .9), M.put(glide(hn, 57, 2.4, [(0, -5), (.2, 7), (.62, 8), (1, -3)], .5), .05, .3, .8, .5)), .85, 1.4)
    mk('fake', 1.2, lambda M: (M.put(cut(hit('BellTree*'), .8, [(0, 0), (.2, 1), (1, 0)]), 0, 0, .4, .5), M.put(bf(white(.3), 900, 5000) * curve(.3, [(0, 0), (.15, 1), (1, 0)]) * .4, 0, 0, .3), run(M, harp, (86, 81, 74), .05, .5, .5)), .55, .7)
    mk('tongue', .7, lambda M: (M.put(glide(cl, 62, .2, [(0, 0), (.5, 14), (1, 2)], .7), 0, 0, .1), M.put(splash(.16, .7), .16, 0, .05), M.play(vnp, 81, .15, .12, .7)), .65, .3)
    mk('jump', 1.6, lambda M: (run(M, harp, (69, 74, 77, 81, 86, 81), .045, .8, .6), M.put(glide(fl, 77, .5, [(0, -7), (.5, 5), (1, 0)], .5), .03, 0, .6)), .65, .9)
    mk('caw', 1.5, lambda M: [M.put(np.tanh(glide(bs, 58, .3, [(0, 3), (.2, 8), (1, -3)], .95) * 5) * .35 + bf(white(.3), 900, 3600) * curve(.3, [(0, 0), (.1, 1), (.7, .6), (1, 0)]) * .18, .02 + i * .42, 0, .35, 1 - i * .25) for i in range(2)], .7, .7)
    mk('mark', 1, lambda M: (M.put(splash(.5, 1.2), .02, 0, .15), M.play(spc, 43, .01, .15, .7), M.put(paper(.12), 0, 0, .05)), .75, .4)
    mk('clean', 1.4, lambda M: (M.put(splash(.7), 0, 0, .2), run(M, harp, (77, 81, 86, 89), .06, .8, .45, .1)), .6, .7)
    mk('herd', .9, lambda M: (run(M, mar, (69, 74), .1, .4, .7), M.put(hit('Sleighbells_Hit*'), .1, 0, .2, .35)), .55, .5)
    mk('wink', 1.6, lambda M: (M.put(glide(trv, 81, .8, [(0, 0), (.5, 1), (1, 0)], .7), 0, 0, .4), M.play(gl, 87, .02, 1, .5), M.play(gl, 81, .16, 1, .4)), .5, .9)
    mk('down', 3.4, lambda M: ([M.put(hit(f'BDrumNewhit_v{5 + i % 2}*'), .02 + t, 0, .4, 1) for i, t in enumerate((0, .55, 1.1))], M.put(glide(vc, 50, 2.4, [(0, 7), (1, -10)], .7), .05, 0, .5), M.play(tb, 38, 1.1, 1.6, .8), M.play(tb, 44, 1.1, 1.6, .6)), .9, 1.1)
    mk('up', 2.4, lambda M: (M.put(glide(vc, 45, 1.4, [(0, -5), (1, 12)], .6), .02, 0, .5), run(M, harp, (50, 57, 62, 69, 74, 81), .08, 1, .5, .2)), .7, 1)
    mk('bite', 1.3, lambda M: (M.put(hit('Snare2-HitNS_v5*'), .003, 0, .15, .6), M.put(hit('Claves1_Hit_v3*'), .01, 0, .1, .8), M.put(hit('BDrumNewhit_v6*'), .02, 0, .3, .9), M.put(grains(.25, 30, 600, 3500, .01, .04, 1.4), .03, 0, .1), M.play(tb, 36, .02, .4, .8)), .9, .5)
    mk('flip', 1.8, lambda M: (M.put(paper(.7, 1.6), 0, -.3, .15), M.put(paper(.5, 1.4), .35, .4, .15), M.put(glide(trv, 62, .9, [(0, 0), (.5, 12), (1, -5)], .6), .05, 0, .4)), .75, .6)
    mk('flock', 3.2, lambda M: ([M.play(hn, n, t, .5, .75) for n, t in ((62, .02), (62, .34), (69, .66))], M.play(hn, 65, 1.0, 1.3, .7), M.play(hn, 50, 1.0, 1.3, .6), M.put(grains(1.6, 150, 90, 700, .02, .07, 1.6, .8), .5, 0, .2)), .75, 1)
    mk('trap', .9, lambda M: (M.put(hit('Ratchet1-Crank_v1*')[:int(.4 * SR)], 0, 0, .1, .8), M.put(cut(hit('Anvil_Hit1_v1*'), .5, [(0, 1), (1, 0)]), .34, 0, .15, .35)), .55, .4)
    mk('snap', 1.4, lambda M: (M.put(cut(hit('Anvil_Hit1_v3*'), .9, [(0, 1), (1, 0)]), .003, 0, .3, .8), M.put(hit('Snare2-HitNS_v6*'), .003, 0, .15, .5), M.put(hit('BrakeDrum1_Hammer_v3*'), .01, 0, .25, .5), M.play(tim, 38, .01, .5, .8)), .92, .6)
    mk('lure', 3.4, lambda M: (run(M, gl, (81, 86, 88, 93), .16, 2, .4), run(M, harp, (57, 62, 69, 74, 81), .12, 2, .5), M.put(glide(fl, 81, 2.2, [(0, -3), (.4, 2), (1, 0)], .45), .3, 0, .9, .8), M.play(va, 62, .1, 2.4, .4)), .65, 1.3)
    mk('puff', .9, lambda M: M.put(bf(white(.5), 300, 2400) * curve(.5, [(0, 0), (.2, 1), (1, 0)]) * .5, 0, 0, .2), .4, .4)
    y = loopify(rain(8.5), 1); save(f'{OUT}/rain_loop.mp3', y / np.abs(y).max() * .5, 7)
