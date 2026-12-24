"""Сэмплер на живых записях VSCO 2 Community Edition (CC0) + зал."""
import glob, os, re
import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
LIB = os.environ.get('VSCO', 'VSCO-2-CE')
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
rng = np.random.default_rng(7)


def load(path):
    x, sr = sf.read(path, dtype='float32', always_2d=True)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x[:, :2]
    if sr != SR:
        t = np.arange(int(len(x) * SR / sr)) * sr / SR
        x = np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1).astype(np.float32)
    m = np.abs(x).max(1); pk = m.max() + 1e-9
    i = np.argmax(m > pk * .03)
    return x[max(0, i - 60):]


def pitch(x):
    """Основной тон по автокорреляции — имена файлов в библиотеке живут в разных октавах."""
    m = x.mean(1); a = int(.12 * SR); s = m[a:a + 8192]
    if len(s) < 4096: s = m[:8192]
    s = s - s.mean(); f = np.fft.rfft(s * np.hanning(len(s)), 32768); ac = np.fft.irfft(np.abs(f) ** 2)
    lo, hi = int(SR / 2200), int(SR / 28)
    ac = ac / (ac[0] + 1e-9); d = ac[lo:hi]; best = d.max()
    for i in range(1, len(d) - 1):
        if d[i] > .86 * best and d[i] >= d[i - 1] and d[i] >= d[i + 1]: return SR / (lo + i)
    return SR / (lo + int(d.argmax()))


class Inst:
    def __init__(self, pat, gain=1.0, pan=0.0, rel=.25, vmax=9, shift=None, att=0):
        self.z = {}; offs = []; fs = sorted(glob.glob(os.path.join(LIB, pat)))
        for f in fs:
            b = os.path.basename(f); m = re.search(r'(?:^|_)([A-G])(#|b)?(\d)(?=_|\.|$)', b)
            if not m: continue
            v = re.search(r'_v(\d)', b); v = int(v.group(1)) if v else 1
            if v > vmax: continue
            n = N[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0) + 12 * (int(m[3]) + 1)
            self.z.setdefault(n, []).append((v, f))
        for n in list(self.z)[::max(1, len(self.z) // 5)]:
            f0 = pitch(load(self.z[n][0][1])); offs.append(round((69 + 12 * np.log2(f0 / 440) - n) / 12) * 12)
        self.off = shift if shift is not None else (int(np.median(offs)) if offs else 0)
        self.fix, self.lv = {}, {}
        self.gain, self.pan, self.rel, self.att = gain, pan, rel, att; self.c = {}; self.rr = 0
        # ровняем громкость инструмента
        pk = [np.abs(load(zs[-1][1])).max() for zs in list(self.z.values())[:6]]; self.norm = .5 / (np.median(pk) + 1e-6)

    def get(self, f):
        if f not in self.c: self.c[f] = load(f)
        return self.c[f]

    def tune(self, f, n):
        """Подстройка сэмпла: ищем пик спектра рядом с нотой (в полутонах)."""
        if f not in self.fix:
            m = self.get(f).mean(1)[int(.08 * SR):int(.08 * SR) + 32768]; sp = np.abs(np.fft.rfft(m * np.hanning(len(m)), 262144)); fr = 440 * 2 ** ((n + self.off - 69) / 12); hz = SR / 262144; best = None
            for h in (1, 2):
                a, b = int(fr * h * 2 ** (-.9 / 12) / hz), int(fr * h * 2 ** (.9 / 12) / hz); k = a + int(sp[a:b].argmax()); e = sp[k]; d = 12 * np.log2(k * hz / (fr * h))
                if best is None or e > best[0] * 3: best = (e, d)
            self.fix[f] = float(best[1]) if abs(best[1]) < .85 else 0.0
        return self.fix[f]

    def note(self, midi, dur, vel):
        t = midi - self.off; k = min(self.z, key=lambda n: abs(n - t)); zs = self.z[k]; vs = sorted({v for v, _ in zs}); v = vs[min(len(vs) - 1, int(vel * len(vs)))]
        fs = [f for q, f in zs if q == v]; self.rr += 1; f = fs[self.rr % len(fs)]; x = self.get(f); r = 2 ** ((t - k - self.tune(f, k)) / 12)
        L = int(min(len(x) / r - 2, (dur + self.rel) * SR)); L = max(L, 64); p = np.arange(L) * r; i = p.astype(int); fr = (p - i)[:, None].astype(np.float32)
        y = x[i] * (1 - fr) + x[i + 1] * fr; R = min(L, int(self.rel * SR)); env = np.ones(L, np.float32); env[-R:] = np.cos(np.linspace(0, np.pi / 2, R)) ** 1.5
        if self.att: A = min(L, int(self.att * SR)); env[:A] *= np.linspace(0, 1, A) ** .8
        return y * env[:, None] * self.lev(f) * self.gain * (.3 + .7 * vel)

    def lev(self, f):
        """Ровняем сэмплы по громкости первых 0.7 с, чтобы gain значил одно и то же у всех."""
        if f not in self.lv: x = self.get(f)[:int(.7 * SR)]; self.lv[f] = .1 / (float(np.sqrt((x ** 2).mean())) + 1e-6)
        return self.lv[f]


class Drums(Inst):
    """Литавры: высоты в именах нет, измеряем."""
    def __init__(self, gain=1.0):
        self.z, self.fix, self.lv, self.c, self.rr, self.off = {}, {}, {}, {}, 0, 0; self.gain, self.pan, self.rel, self.att, self.norm = gain, 0, 1.6, 0, 1.0
        for i in range(1, 6):
            fs = sorted(glob.glob(os.path.join(LIB, f'Percussion/Timpani/Timpani{i}_Hit_*.wav'))); x = load(fs[-1]).mean(1)[4000:4000 + 32768]; sp = np.abs(np.fft.rfft(x * np.hanning(len(x)), 262144)); hz = SR / 262144; a, b = int(60 / hz), int(260 / hz)
            f0 = (a + int(sp[a:b].argmax())) * hz; n = 69 + 12 * np.log2(f0 / 440); self.z[n] = [(int(re.search(r'_v(\d)', f)[1]), f) for f in fs]
        self.norm = .5 / np.median([np.abs(self.get(z[-1][1])).max() for z in self.z.values()])

    def tune(self, f, n): return 0.0


def hall(sec=2.4, seed=1, bright=5200):
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR
    ir = r.standard_normal((n, 2)) * np.exp(-t * 6.9 / sec)[:, None]; ir = sosfilt(butter(2, bright, 'low', fs=SR, output='sos'), ir, axis=0); ir = sosfilt(butter(2, 180, 'high', fs=SR, output='sos'), ir, axis=0)
    pre = int(.018 * SR); ir[:pre] *= .1
    for d, g in ((.011, .7), (.019, .55), (.027, .5), (.041, .35)): ir[int(d * SR), r.integers(0, 2)] += g * 14
    return (ir / np.sqrt((ir ** 2).sum(0))).astype(np.float32)


HALL = hall()


class Mix:
    def __init__(self, sec): self.n = int(sec * SR); self.dry = np.zeros((self.n, 2), np.float32); self.wet = np.zeros((self.n, 2), np.float32)

    def put(self, y, t, pan=0, send=.3, g=1):
        i = int(max(0, t) * SR); L = min(len(y), self.n - i)
        if L <= 0: return
        a = (pan + 1) * np.pi / 4; p = np.array([np.cos(a), np.sin(a)], np.float32) * 1.3; z = y[:L] * p * g; self.dry[i:i + L] += z; self.wet[i:i + L] += z * send

    def play(self, ins, midi, t, dur, vel=.6, send=.32, hum=.012):
        t = t + rng.normal() * hum; vel = float(np.clip(vel * (1 + rng.normal() * .07), .05, 1)); self.put(ins.note(midi, dur, vel), t, ins.pan, send)

    def out(self, peak=.85, loop=None, rev=1.0, hp=35):
        y = self.dry + fftconvolve(self.wet, HALL, axes=0)[:self.n].astype(np.float32) * rev; y = sosfilt(butter(2, hp, 'high', fs=SR, output='sos'), y, axis=0)
        if loop: L = int(loop * SR); tail = y[L:]; y = y[:L].copy(); y[:len(tail)] += tail[:L]
        k = peak / (np.abs(y).max() + 1e-9); return np.tanh(y * k * 1.15) / np.tanh(1.15)


def save(path, y, q=5):
    import subprocess, tempfile
    f = tempfile.mktemp('.wav'); sf.write(f, y, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-c:a', 'libmp3lame', '-q:a', str(q), path], check=True); os.remove(f)
    print(os.path.basename(path), round(len(y) / SR, 2), 'с', os.path.getsize(path) // 1024, 'КБ', 'rms', round(float(np.sqrt((y ** 2).mean())), 3))
