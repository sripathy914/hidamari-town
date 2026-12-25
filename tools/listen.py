# Looks at recordings the way an ear would complain about them:  python tools/listen.py out.jpg a.wav b.wav ...
#   constant  the level that never goes away (10th percentile of short moments), A-weighted, in dB
#   music     the level of the louder moments (90th percentile)
#   buzz      a regular flutter 15 to 300 times a second in some band: its rate, its band and how loud that flutter is
#   hum       steady tones that never stop: frequency and level
import sys, wave, numpy as np
from PIL import Image, ImageDraw
def load(p):
    w = wave.open(p); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float64) / 32768; return x, sr
def aw(f):
    f = np.maximum(f, 1.0); n = 12194**2 * f**4; d = (f**2 + 20.6**2) * np.sqrt((f**2 + 107.7**2) * (f**2 + 737.9**2)) * (f**2 + 12194**2); return n / d * 10**(2.0/20)
db = lambda v: 20 * np.log10(np.maximum(v, 1e-7))
def frames(x, n, h):
    k = 1 + max(0, (len(x) - n) // h); i = np.arange(n)[None, :] + h * np.arange(k)[:, None]; return x[i]
def study(x, sr):
    n = 2400; F = np.fft.rfft(frames(x, n, n // 2) * np.hanning(n), axis=1); f = np.fft.rfftfreq(n, 1 / sr); W = aw(f); P = (np.abs(F) * W / (n * .5 * .5))**2 * .375
    lev = db(np.sqrt(P.sum(1))); out = {'constant': np.percentile(lev, 10), 'loud': np.percentile(lev, 90)}
    # flutter: the envelope of each band, and whether it beats regularly
    X = np.fft.fft(x); fr = np.fft.fftfreq(len(x), 1 / sr); best = (-99, 0, 0)
    for lo in [100, 200, 400, 800, 1600, 2600, 3600, 4800, 6400, 8500]:
        hi = lo * 1.6; m = ((fr > lo) & (fr < hi)); env = np.abs(np.fft.ifft(X * m * 2)); q = int(sr / 1200); env = env[:len(env) // q * q].reshape(-1, q).mean(1); es = sr / q
        seg = frames(env, 1200, 600); S = np.abs(np.fft.rfft((seg - seg.mean(1, keepdims=True)) * np.hanning(1200), axis=1)) / 300; S = np.median(S, axis=0); mf = np.fft.rfftfreq(1200, 1 / es); r = (mf > 14) & (mf < 320)
        k = np.argmax(np.where(r, S, 0)); floor = np.median(S[r]);
        if S[k] > floor * 4: 
            v = db(S[k] * aw(np.array([lo * 1.25]))[0]);
            if v > best[0]: best = (v, mf[k], lo)
    out['buzz'] = best
    # steady tones: lines that are there all the time
    N = 16384; G = np.abs(np.fft.rfft(frames(x, N, N // 4) * np.hanning(N), axis=1)) / (N * .25); g = np.percentile(G, 20, axis=0) * aw(np.fft.rfftfreq(N, 1 / sr)); ff = np.fft.rfftfreq(N, 1 / sr); loc = np.array([np.median(g[max(0, i - 40):i + 40]) for i in range(len(g))]); r = (ff > 35) & (ff < 9000) & (g > loc * 5); L = []
    gg = np.where(r, g, 0)
    for _ in range(3):
        i = int(np.argmax(gg));
        if gg[i] <= 0: break
        L.append((ff[i], db(gg[i]))); gg[max(0, i - 6):i + 7] = 0
    out['hum'] = [l for l in L if l[1] > -78]; return out
def picture(x, sr, w=430, h=150):
    n = 4096; hop = max(1, (len(x) - n) // w); F = np.abs(np.fft.rfft(frames(x, n, hop)[:w] * np.hanning(n), axis=1)) / (n * .25); f = np.geomspace(50, 14000, h); idx = np.clip((f / sr * n).astype(int), 1, n // 2 - 1); I = np.stack([F[:, i:max(i + 1, int(i * 1.03) + 1)].max(1) for i in idx], 1); I = db(I); v = np.clip((I + 95) / 65, 0, 1).T[::-1]
    return Image.fromarray((np.stack([np.clip(v * 2.2 - .5, 0, 1), np.clip(v * 1.7 - .55, 0, 1) * .95, np.clip(np.where(v < .5, v * 1.7, 1.5 - v * 1.3), 0, 1)], 2) * 255).astype(np.uint8))
if __name__ == '__main__':
    out = sys.argv[1]; files = sys.argv[2:]; cols = 3; W, H = 440, 176; img = Image.new('RGB', (cols * W, ((len(files) + cols - 1) // cols) * H), '#111'); d = ImageDraw.Draw(img)
    print(f"{'place':<18}{'constant':>9}{'loud':>7}   buzz (level, times a second, band)      steady hum")
    for i, p in enumerate(files):
        x, sr = load(p); s = study(x, sr); nm = p.replace('\\', '/').split('/')[-1][:-4]; b = s['buzz']; print(f"{nm:<18}{s['constant']:>9.1f}{s['loud']:>7.1f}   " + (f"{b[0]:6.1f} dB  {b[1]:5.0f}/s  {b[2]:>5} Hz" if b[0] > -80 else '   none' + ' ' * 20) + '        ' + ', '.join(f'{f:.0f} Hz {l:.0f}' for f, l in s['hum']))
        X, Y = (i % cols) * W, (i // cols) * H; img.paste(picture(x, sr), (X + 5, Y + 20)); d.text((X + 6, Y + 4), nm + f"   constant {s['constant']:.0f} dB", fill='white')
    img.save(out, quality=88)
