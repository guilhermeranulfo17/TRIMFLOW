#!/usr/bin/env bash
# Junta o vídeo sem áudio com a mixagem masterizada: H.264 + AAC 256 kbps, 28,5 s.
set -euo pipefail
cd "$(dirname "$0")/.."
ffmpeg -y -hide_banner -loglevel error -i saida/orkestra_comercial_16x9_sem_audio.mp4 -i public/audio/mixagem.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -t 28.5 -movflags +faststart saida/orkestra_comercial_16x9.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,bit_rate,sample_rate -show_entries format=duration -of compact saida/orkestra_comercial_16x9.mp4
