# Synthesise 「くいしんぼうひめ、ヒメ！」 with VOICEVOX 満別花丸（元気）and print it as base64 MP3 lines (VCLIP ...).
import sys, glob, os, io, wave, base64, hashlib, traceback
from array import array
root = sys.argv[1]
TEXT = 'くいしんぼうひめ、ヒメ！'
def pick(pattern):
    r = sorted(glob.glob(os.path.join(root, '**', pattern), recursive=True)); return r
try:
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    libs = [p for p in pick('*onnxruntime*.so*') if os.path.isfile(p)]
    print('VVX-PY: onnxruntime libs', libs)
    try: ort = Onnxruntime.load_once(filename=libs[0])
    except Exception as e:
        print('VVX-PY: load_once(filename) failed', e); ort = Onnxruntime.load_once()
    dic = [os.path.dirname(p) for p in pick('sys.dic')]
    print('VVX-PY: dict', dic)
    syn = Synthesizer(ort, OpenJtalk(dic[0]))
    style = None
    for vvm in pick('*.vvm'):
        with VoiceModelFile.open(vvm) as m:
            metas = m.metas
            print('VVX-PY:', os.path.basename(vvm), [(c.name, [(s.name, s.id) for s in c.styles]) for c in metas])
            for c in metas:
                if '満別花丸' in c.name:
                    for s in c.styles:
                        if s.name == '元気': style = s.id
            if style is not None and not getattr(syn, '_vvx_loaded', False):
                syn.load_voice_model(m); syn._vvx_loaded = True; print('VVX-PY: loaded', vvm, 'style', style); break
    if style is None: raise SystemExit('VVX-PY: 満別花丸 元気 not found')
    q = syn.create_audio_query(TEXT, style)
    print('VVX-PY: query defaults', q.speed_scale, q.pitch_scale, q.intonation_scale, q.volume_scale)
    q.speed_scale = 1.1; q.pitch_scale = 0.03; q.intonation_scale = 1.4; q.volume_scale = 1.3
    q.pre_phoneme_length = 0.04; q.post_phoneme_length = 0.12
    wav = syn.synthesis(q, style)
    with wave.open(io.BytesIO(wav)) as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes(); pcm = array('h', w.readframes(n))
    if ch == 2: pcm = array('h', pcm[::2])
    peak = max(1, max(abs(x) for x in pcm)); g = min(4.0, 29000 / peak)
    pcm = array('h', (max(-32767, min(32767, int(x * g))) for x in pcm))
    import lameenc
    enc = lameenc.Encoder(); enc.set_bit_rate(64); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
    mp3 = bytes(enc.encode(pcm.tobytes()) + enc.flush())
    b = base64.b64encode(mp3).decode()
    parts = [b[i:i + 800] for i in range(0, len(b), 800)]
    print(f'VCLIP-META hanamaru sr={sr} dur={len(pcm)/sr:.2f}s gain={g:.2f} mp3={len(mp3)} b64={len(b)} parts={len(parts)} md5={hashlib.md5(mp3).hexdigest()}')
    for i, p in enumerate(parts): print(f'VCLIP {i:03d} {p}')
except SystemExit as e: print(e)
except Exception: print('VVX-PY: ERROR'); traceback.print_exc()
