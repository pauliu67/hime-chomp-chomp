#!/usr/bin/env bash
# One-off helper (removed again once the clips are in the game): synthesise Hime's voice lines
# with VOICEVOX (満別花丸・元気) on the build machine and print them, base64 MP3, to the build log.
# Paul accepted the VOICEVOX voice-model terms (credit: "VOICEVOX:満別花丸"). Never fails the build.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
W=/tmp/vvx; rm -rf "$W"; mkdir -p "$W"; cd "$W" || exit 0
log(){ echo "VVX: $*"; }
export PIP_BREAK_SYSTEM_PACKAGES=1 PIP_DISABLE_PIP_VERSION_CHECK=1 PATH="$HOME/.local/bin:$PATH"
V=0.17.0; MV=0.17.1
WHL="https://github.com/VOICEVOX/voicevox_core/releases/download/$V/voicevox_core-$V-cp310-abi3-manylinux_2_34_x86_64.whl"
{ python3 -m pip install -q "$WHL" lameenc "onnxruntime>=1.17.3,<1.24" || python3 -m pip install --user -q "$WHL" lameenc "onnxruntime>=1.17.3,<1.24"; } 2>&1 | tail -2 | sed 's/^/VVX-PIP: /'
G=https://github.com
mkdir -p vc/models/vvms vc/dict vc/onnxruntime
# direct release downloads (no GitHub API, so no rate limit)
curl -fsSL "$G/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz" | tar xz -C vc/dict || log "dict download failed"
curl -fsSL "$G/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz" | tar xz -C vc/onnxruntime 2>/dev/null || log "voicevox onnxruntime download failed (will use pip onnxruntime)"
for n in $(seq 0 25); do curl -fsSL -o "vc/models/vvms/$n.vvm" "$G/VOICEVOX/voicevox_vvm/releases/download/$MV/$n.vvm" || rm -f "vc/models/vvms/$n.vvm"; done
log "dict: $(ls vc/dict) | ort: $(find vc/onnxruntime -name '*.so*' | head -2 | tr '\n' ' ') | vvm files: $(ls vc/models/vvms | wc -l)"
timeout 600 python3 -u "$HERE/voice_gen.py" "$W/vc" 2>&1
log "done"
exit 0
