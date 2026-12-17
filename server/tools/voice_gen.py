# Synthesise Hime's voice lines with VOICEVOX 満別花丸（元気）and print each as base64 MP3 lines ("VCLIP name idx data").
import sys, glob, os, io, wave, base64, hashlib, traceback
from array import array
root = sys.argv[1]
LINES = [  # name, text, speed, pitch, intonation
    ('shout', 'くいしんぼうひめ、ヒメ！', 1.10, 0.03, 1.40),
    ('ganbare', 'ヒメ、がんばれー！', 1.12, 0.05, 1.55),
    ('dog', 'ヒメヒメ、ドッグ！', 1.12, 0.05, 1.50),
]
def pick(pattern): return sorted(glob.glob(os.path.join(root, '**', pattern), recursive=True))
try:
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    libs = [p for p in pick('*onnxruntime*.so*') if os.path.isfile(p)]
    if not libs:
        import onnxruntime
        libs = sorted(glob.glob(os.path.join(os.path.dirname(onnxruntime.__file__), 'capi', 'libonnxruntime.so*')))
    print('VVX-PY: onnxruntime', [os.path.basename(x) for x in libs])
    ort = Onnxruntime.load_once(filename=libs[0])
    dic = [os.path.dirname(p) for p in pick('sys.dic')]
    syn = Synthesizer(ort, OpenJtalk(dic[0]))
    style = None
    for vvm in sorted(pick('*.vvm'), key=lambda p: int(os.path.basename(p).split('.')[0])):
        with VoiceModelFile.open(vvm) as m:
            for c in m.metas:
                if '満別花丸' in c.name:
                    for s in c.styles:
                        if s.name == '元気': style = s.id
            if style is not None:
                syn.load_voice_model(m); print('VVX-PY: loaded', os.path.basename(vvm), 'style', style); break
    if style is None: raise SystemExit('VVX-PY: 満別花丸 元気 not found')
    import lameenc
    for name, text, sp, pi, it in LINES:
        q = syn.create_audio_query(text, style)
        q.speed_scale = sp; q.pitch_scale = pi; q.intonation_scale = it; q.volume_scale = 1.3
        q.pre_phoneme_length = 0.04; q.post_phoneme_length = 0.1
        with wave.open(io.BytesIO(syn.synthesis(q, style))) as w:
            sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes(); pcm = array('h', w.readframes(n))
        if ch == 2: pcm = array('h', pcm[::2])
        g = min(4.0, 29000 / max(1, max(abs(x) for x in pcm)))
        pcm = array('h', (max(-32767, min(32767, int(x * g))) for x in pcm))
        enc = lameenc.Encoder(); enc.set_bit_rate(48); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
        mp3 = bytes(enc.encode(pcm.tobytes()) + enc.flush())
        b = base64.b64encode(mp3).decode(); parts = [b[i:i + 3000] for i in range(0, len(b), 3000)]
        print(f'VCLIP-META {name} sr={sr} dur={len(pcm)/sr:.2f}s mp3={len(mp3)} parts={len(parts)} md5={hashlib.md5(mp3).hexdigest()}')
        for i, p in enumerate(parts): print(f'VCLIP {name} {i:02d} {p}')
except SystemExit as e: print(e)
except Exception: print('VVX-PY: ERROR ' + traceback.format_exc().replace(chr(10), ' | '))
