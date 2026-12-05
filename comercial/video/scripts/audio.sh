#!/usr/bin/env bash
# Gera trilha + efeitos + mixagem (scripts/audio.py) e masteriza em -14 LUFS / -1 dBTP (ffmpeg loudnorm, 2 passadas).
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/audio.py
IN=public/audio/mixagem_bruta.wav
J=$(ffmpeg -hide_banner -nostats -i "$IN" -af "alimiter=level_in=2.8:limit=0.5:attack=3:release=60:level=false,loudnorm=I=-14:TP=-1.1:LRA=9:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
mi=$(echo "$J" | python3 -c 'import json,sys;print(json.load(sys.stdin)["input_i"])')
mtp=$(echo "$J" | python3 -c 'import json,sys;print(json.load(sys.stdin)["input_tp"])')
mlra=$(echo "$J" | python3 -c 'import json,sys;print(json.load(sys.stdin)["input_lra"])')
mth=$(echo "$J" | python3 -c 'import json,sys;print(json.load(sys.stdin)["input_thresh"])')
off=$(echo "$J" | python3 -c 'import json,sys;print(json.load(sys.stdin)["target_offset"])')
ffmpeg -y -hide_banner -loglevel error -i "$IN" -af "alimiter=level_in=2.8:limit=0.5:attack=3:release=60:level=false,loudnorm=I=-14:TP=-1.1:LRA=9:measured_I=$mi:measured_TP=$mtp:measured_LRA=$mlra:measured_thresh=$mth:offset=$off:linear=true,aresample=48000" -c:a pcm_s24le public/audio/mixagem.wav
echo "--- medição final"
ffmpeg -hide_banner -nostats -i public/audio/mixagem.wav -af ebur128=peak=true -f null - 2>&1 | grep -A12 Summary | grep -E "I:|Peak:|LRA:"
