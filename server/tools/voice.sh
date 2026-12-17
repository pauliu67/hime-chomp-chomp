#!/usr/bin/env bash
# One-off helper (removed again once the clip is in the game): synthesise the opening shout
# with VOICEVOX (満別花丸・元気) on the build machine and print it, base64 MP3, to the build log.
# Paul accepted the VOICEVOX voice-model terms (credit: "VOICEVOX:満別花丸"). Never fails the build.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
W=/tmp/vvx; rm -rf "$W"; mkdir -p "$W"; cd "$W" || exit 0
log(){ echo "VVX: $*"; }
log "python: $(command -v python3) $(python3 --version 2>&1) | curl: $(command -v curl)"
export PIP_BREAK_SYSTEM_PACKAGES=1 PIP_DISABLE_PIP_VERSION_CHECK=1 PATH="$HOME/.local/bin:$PATH"
if ! python3 -m pip --version >/dev/null 2>&1; then
  log "no pip, bootstrapping"
  curl -fsSL https://bootstrap.pypa.io/get-pip.py -o get-pip.py && python3 get-pip.py --user -q 2>&1 | tail -3
fi
V=0.17.0
WHL="https://github.com/VOICEVOX/voicevox_core/releases/download/$V/voicevox_core-$V-cp310-abi3-manylinux_2_34_x86_64.whl"
{ python3 -m pip install -q "$WHL" lameenc || python3 -m pip install --user -q "$WHL" lameenc; } 2>&1 | tail -3 | sed 's/^/VVX-PIP: /'
python3 -c "import voicevox_core,lameenc;print('VVX-PIP: import ok')" 2>&1 | tail -1
curl -fsSL -o download "https://github.com/VOICEVOX/voicevox_core/releases/download/$V/download-linux-x64" && chmod +x download || log "downloader fetch failed"
yes y | timeout 900 ./download -o vc --only onnxruntime dict models --models-pattern '[0-9]*.vvm' 2>&1 | tail -2 | sed 's/^/VVX-DL: /'
if [ ! -d vc/models ]; then
  log "retry without --only"
  yes y | timeout 900 ./download -o vc --models-pattern '[0-9]*.vvm' 2>&1 | tail -25 | sed 's/^/VVX-DL2: /'
fi
log "vvm files: $(ls vc/models/vvms 2>/dev/null | wc -l)"
timeout 600 python3 -u "$HERE/voice_gen.py" "$W/vc" 2>&1
log "done"
exit 0
