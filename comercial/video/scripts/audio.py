#!/usr/bin/env python3
"""
Trilha original, efeitos e mixagem do comercial (tudo sintetizado aqui, sem amostra de terceiros).

Lê os tempos de src/config.ts (EFEITOS, FALA, VOZ_INICIO, DURACAO_S) e a locução da Fase 3,
gera public/audio/trilha.wav, public/audio/efeitos.wav e public/audio/mixagem_bruta.wav.
A masterização (-14 LUFS, -1 dBTP) é feita depois pelo ffmpeg em scripts/audio.sh.
Uso (de comercial/video): python3 scripts/audio.py
"""
import json
import subprocess
import wave

import numpy as np

SR = 48000
RNG = np.random.default_rng(20261205)

cfg = json.loads(
    subprocess.check_output(
        [
            "node",
            "--experimental-strip-types",
            "--no-warnings",
            "-e",
            "import('./src/config.ts').then(m=>console.log(JSON.stringify("
            "{EFEITOS:m.EFEITOS,FALA:m.FALA,VOZ_INICIO:m.VOZ_INICIO,DURACAO_S:m.DURACAO_S,CENA:m.CENA})))",
        ]
    )
)
DUR = cfg["DURACAO_S"]
N = int(round(DUR * SR))
FALA = cfg["FALA"]


# ---------- utilidades ----------
def ler_wav(caminho):
    with wave.open(caminho, "rb") as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    assert sr == SR, sr
    if sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        x = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16))
        x = np.where(x >= 1 << 23, x - (1 << 24), x) / float(1 << 23)
    else:
        x = np.frombuffer(raw, dtype=np.int16) / 32768.0
    return x.reshape(-1, ch).T.astype(np.float64)


def gravar_wav(caminho, x):
    x = np.clip(x, -1, 1)
    y = (x.T * (2**23 - 1)).astype(np.int32)
    b = np.zeros((y.shape[0], y.shape[1], 3), dtype=np.uint8)
    b[..., 0] = y & 0xFF
    b[..., 1] = (y >> 8) & 0xFF
    b[..., 2] = (y >> 16) & 0xFF
    with wave.open(caminho, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(b.tobytes())


def filtro(x, baixo=None, alto=None, ordem=2):
    """Passa-faixa suave no domínio da frequência (sem fase): baixo = corte do passa-altas."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if alto:
        g *= 1 / np.sqrt(1 + (f / alto) ** (2 * ordem))
    if baixo:
        g *= 1 / np.sqrt(1 + (baixo / np.maximum(f, 1e-3)) ** (2 * ordem))
    return np.fft.irfft(X * g, len(x))


def nota(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env_ad(n, ataque, decai):
    t = np.arange(n) / SR
    a = np.minimum(t / max(ataque, 1e-4), 1)
    return a * np.exp(-np.maximum(t - ataque, 0) / decai)


def colocar(buf, sinal, t, ganho=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= buf.shape[1]:
        return
    s = sinal[: buf.shape[1] - i] * ganho
    if i < 0:
        s = s[-i:]
        i = 0
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    buf[0, i : i + len(s)] += s * l * np.sqrt(2)
    buf[1, i : i + len(s)] += s * r * np.sqrt(2)


# ---------- instrumentos ----------
def pluck(freq, dur=0.5, brilho=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for h, a in [(1, 1.0), (2, 0.45 * brilho), (3, 0.22 * brilho), (4, 0.1 * brilho)]:
        s += a * np.sin(2 * np.pi * freq * h * t) * np.exp(-t * (6 + 5 * h))
    return s * env_ad(n, 0.003, 0.35)


def pad(freqs, dur, ataque=0.6, solta=1.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for d in (-0.12, 0.0, 0.11):  # leve desafinação (coro)
            ff = f * 2 ** (d / 12)
            for h, a in [(1, 1.0), (2, 0.35), (3, 0.12)]:
                s += a * np.sin(2 * np.pi * ff * h * t + RNG.uniform(0, 6.28))
    s /= len(freqs) * 3
    env = np.minimum(t / ataque, 1) * np.clip((dur - t) / solta, 0, 1)
    return s * env


def kick():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 46 + 90 * np.exp(-t * 28)
    fase = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(fase) * np.exp(-t * 7.5)
    s += 0.25 * filtro(RNG.standard_normal(n), 1500, 6000) * np.exp(-t * 120)
    return np.tanh(s * 1.4) * 0.9


def clap():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    e = np.zeros(n)
    for k in (0.0, 0.011, 0.022):
        e += np.exp(-np.maximum(t - k, 0) * 60) * (t >= k)
    e += 0.6 * np.exp(-t * 14)
    return filtro(RNG.standard_normal(n), 900, 5500) * e * 0.5


def chimbal(aberto=False):
    n = int((0.22 if aberto else 0.06) * SR)
    t = np.arange(n) / SR
    return filtro(RNG.standard_normal(n), 7000, 16000) * np.exp(-t * (18 if aberto else 70)) * 0.35


def baixo(freq, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)
    return np.tanh(1.6 * s) * env_ad(n, 0.005, dur * 0.8) * 0.5


# ---------- trilha (112 BPM, Ré maior: I V vi IV) ----------
BPM = 112
BEAT = 60 / BPM
GOLPE = 6.55  # a queda entra junto com a interface
T0 = GOLPE - BEAT * 16  # grade alinhada na queda
ACORDES = [  # (fundamental MIDI do baixo, notas do acorde)
    (38, [62, 66, 69, 74]),  # D
    (45, [61, 64, 69, 73]),  # A
    (47, [62, 66, 71, 74]),  # Bm
    (43, [62, 67, 71, 74]),  # G
]


def acorde_em(t):
    compasso = int(np.floor((t - T0) / (BEAT * 4)))
    return ACORDES[compasso % 4]


musica = np.zeros((2, N))
FIM_GROOVE = cfg["CENA"]["assinatura"][0]  # 18.6

# pad em tudo, por compasso
c = 0
while T0 + c * BEAT * 4 < DUR:
    ini = T0 + c * BEAT * 4
    if ini + BEAT * 4 > 0:
        _, notas = ACORDES[c % 4]
        g = 0.10 if ini < GOLPE - 0.01 else 0.085
        if ini >= FIM_GROOVE - 0.01:
            g = 0.0
        if g:
            p = pad([nota(m - 12) for m in notas], BEAT * 4 + 1.2, 0.4, 1.0)
            colocar(musica, filtro(p, 120, 2600), ini, g, -0.15)
            colocar(musica, filtro(p, 120, 2600), ini + 0.013, g, 0.15)
    c += 1

# arpejo: esparso na abertura, contínuo na interface
for k in range(int((DUR - T0) / (BEAT / 2)) + 1):
    t = T0 + k * BEAT / 2
    if t < 0.15 or t >= FIM_GROOVE:
        continue
    _, notas = acorde_em(t)
    m = notas[[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] + 12
    if t < GOLPE:
        if k % 2:
            continue  # metade das notas na abertura
        g = 0.07 if t < FALA["eSe"] else 0.085
    else:
        g = 0.1 if t < cfg["CENA"]["notebook"][0] else 0.12
    colocar(musica, pluck(nota(m), 0.45, 0.8), t, g, 0.35 if k % 2 else -0.35)

# bateria e baixo só depois da queda
for k in range(int((FIM_GROOVE - GOLPE) / BEAT) + 1):
    t = GOLPE + k * BEAT
    if t >= FIM_GROOVE - 0.05:
        break
    colocar(musica, kick(), t, 0.55)
    if k % 2 == 1:
        colocar(musica, clap(), t, 0.32, 0.05)
    for meio in (0, 0.5):
        colocar(musica, chimbal(aberto=meio == 0.5 and k % 4 == 3), t + meio * BEAT, 0.5, 0.25 - 0.5 * meio)
    fund, _ = acorde_em(t)
    for meio in (0, 0.5):
        colocar(musica, baixo(nota(fund), BEAT * 0.45), t + meio * BEAT, 0.55 if meio == 0 else 0.4)

# respiro antes da queda: chimbal fininho e subida de ruído
for k in range(int((GOLPE - 2.2) / (BEAT / 2))):
    t = 2.2 + k * BEAT / 2
    if t < GOLPE - 0.1:
        colocar(musica, chimbal(), t, 0.22 if t < FALA["eSe"] else 0.3, 0.3)
n = int(2.4 * SR)
ruido = filtro(RNG.standard_normal(n), 2500, 12000)
subida = ruido * (np.linspace(0, 1, n) ** 3) * 0.16
colocar(musica, subida, GOLPE - 2.4, 1.0)

# acorde final na marca, com cauda longa
fin = pad([nota(m) for m in (50, 57, 62, 66, 69, 74, 78)], DUR - FALA["orquestra"] + 0.2, 0.05, 4.5)
colocar(musica, filtro(fin, 90, 3800), FALA["orquestra"] - 0.03, 0.34)
for i, m in enumerate((74, 78, 81, 86)):
    colocar(musica, pluck(nota(m), 2.5, 0.5), FALA["orquestra"] + i * 0.09, 0.07, -0.4 + i * 0.25)
sub = np.sin(2 * np.pi * nota(38) * np.arange(int(3 * SR)) / SR) * env_ad(int(3 * SR), 0.01, 1.2)
colocar(musica, sub, FALA["orquestra"] - 0.03, 0.22)
# arpejo calmo na assinatura
for k in range(int((DUR - 19.4) / (BEAT / 2))):
    t = 19.4 + k * BEAT / 2
    m = [74, 78, 81, 78, 86, 81, 78, 74][k % 8]
    g = 0.05 * np.clip((DUR - 1.0 - t) / 5.0, 0, 1)
    colocar(musica, pluck(nota(m), 0.6, 0.4), t, g, 0.4 if k % 2 else -0.4)
# saída suave nos últimos segundos
cauda = np.ones(N)
i0 = int((DUR - 3.5) * SR)
cauda[i0:] = np.linspace(1, 0, N - i0) ** 1.5
musica *= cauda

# ---------- efeitos ----------
ef = np.zeros((2, N))


def tecla():
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    s = filtro(RNG.standard_normal(n), 1800, 7000) * np.exp(-t * 140)
    s += 0.4 * np.sin(2 * np.pi * RNG.uniform(1800, 2600) * t) * np.exp(-t * 220)
    return s * 0.5


def clique():
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    s = filtro(RNG.standard_normal(n), 1200, 6000) * (np.exp(-t * 300) + 0.6 * np.exp(-np.maximum(t - 0.045, 0) * 320) * (t > 0.045))
    s += 0.3 * np.sin(2 * np.pi * 1400 * t) * np.exp(-t * 200)
    return s * 0.55


def soltar():
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    f = 140 * np.exp(-t * 10) + 70
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 22) * 0.7
    c = clique()
    return s + np.pad(c, (0, n - len(c)))


def aviso():
    n = int(0.7 * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for i, (f, t0) in enumerate([(nota(88), 0.0), (nota(93), 0.085)]):
        tt = np.maximum(t - t0, 0)
        s += (t >= t0) * (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * f * 2.01 * tt)) * np.exp(-tt * 9)
    return s * 0.22


def passagem():
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(t / 0.6, 0, 1)) ** 2
    s = np.zeros(n)
    for i, (lo, hi) in enumerate([(300, 900), (700, 2000), (1500, 4500), (3000, 9000)]):
        part = filtro(RNG.standard_normal(n), lo, hi)
        centro = 0.18 + i * 0.09
        s += part * np.exp(-((t - centro) / 0.12) ** 2)
    return s * e * 0.55


def marca():
    n = int(2.5 * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for f, a in [(nota(86), 1.0), (nota(90), 0.6), (nota(93), 0.45), (nota(98), 0.25)]:
        s += a * np.sin(2 * np.pi * f * t) * np.exp(-t * 2.4)
    return s * 0.12


E = cfg["EFEITOS"]
for t in E["tecla"]:
    colocar(ef, tecla(), t, RNG.uniform(0.7, 1.0), RNG.uniform(-0.2, 0.2))
for t in E["clique"]:
    colocar(ef, clique(), t - 0.01, 0.9, 0.1)
for t in E["soltar"]:
    colocar(ef, soltar(), t, 0.9)
for t in E["aviso"]:
    colocar(ef, aviso(), t, 1.0, 0.3)
for i, t in enumerate(E["passagem"]):
    colocar(ef, passagem(), t - 0.3, 0.8, -0.3 if i % 2 else 0.3)
for t in E["marca"]:
    colocar(ef, marca(), t, 1.0)

# ---------- locução e ducking ----------
voz_arq = ler_wav("public/audio/locucao.wav")
voz = np.zeros((2, N))
i = int(round(cfg["VOZ_INICIO"] * SR))
m = min(voz_arq.shape[1], N - i)
voz[:, i : i + m] = voz_arq[:, :m]

env = np.abs(voz).max(axis=0)
janela = int(0.03 * SR)
env = np.convolve(env, np.ones(janela) / janela, mode="same")
ativo = (env > 0.01).astype(float)
suav = int(0.18 * SR)
ativo = np.convolve(ativo, np.hanning(suav) / np.hanning(suav).sum(), mode="same")
duck = 10 ** (-7.5 * np.clip(ativo * 1.4, 0, 1) / 20)

musica_d = musica * duck


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(x**2)) + 1e-12)


# equilíbrio: com a voz falando, a trilha (já abaixada) fica ~13 dB abaixo da voz
falando = ativo > 0.5
alvo_db = 13.0
g_musica = 10 ** ((rms_db(voz[:, falando]) - rms_db(musica_d[:, falando]) - alvo_db) / 20)
g_ef = 10 ** ((rms_db(voz[:, falando]) + 4 - 20 * np.log10(np.abs(ef).max() + 1e-12)) / 20)  # pico dos efeitos ~4 dB acima do RMS da voz
mix = voz + musica_d * g_musica + ef * g_ef
print("trilha", round(20 * np.log10(g_musica), 1), "dB; efeitos", round(20 * np.log10(g_ef), 1), "dB")

pico = np.abs(mix).max()
mix = mix / pico * 0.5  # margem; o ffmpeg normaliza
gravar_wav("public/audio/trilha.wav", musica / np.abs(musica).max() * 0.7)
gravar_wav("public/audio/efeitos.wav", ef / max(np.abs(ef).max(), 1e-6) * 0.7)
gravar_wav("public/audio/mixagem_bruta.wav", mix)
print("ok", N / SR, "s")
