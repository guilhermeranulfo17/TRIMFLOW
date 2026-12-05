#!/usr/bin/env bash
# Copia para public/ o que a montagem usa (capturas da Fase 2, locução da Fase 3, fontes)
# e recorta os cartões flutuantes. Rode de comercial/video: bash scripts/preparar.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CAP=../capturas
PUB=public
mkdir -p "$PUB/capturas" "$PUB/cartoes" "$PUB/fontes" "$PUB/audio"
cp "$CAP"/[ABCD]/*.jpg "$PUB/capturas/"
cp ../locucao/orkestra_locucao.wav "$PUB/audio/locucao.wav"
cp ../../src/server/proposta/fontes/Manrope-800.ttf "$PUB/fontes/"
cp ../../src/server/proposta/fontes/Manrope-600.ttf "$PUB/fontes/"
cp node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2 "$PUB/fontes/"
cp node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-ext-400-italic.woff2 "$PUB/fontes/"
# cartões (px do JPEG = px CSS x 2.4); todos recortados das capturas reais
c() { convert "$CAP/$1" -crop "$2" +repage -quality 92 "$PUB/cartoes/$3"; }
c B/066-sino-lista-aberta.jpg 917x816+2410+168 avisos.jpg
c C/079-agenda-dia-19-aberto.jpg 1382x1214+1229+473 agenda-dia-19.jpg
c B/075-funil-ana-reservada.jpg 552x259+3192+586 card-ana-reservada.jpg
convert "$CAP/D/052-proposta-celular-topo.jpg" -crop 1032x1500+0+0 +repage -quality 92 "$PUB/cartoes/proposta-celular.jpg"
convert "$CAP/D/proposta-pdf-pagina-2.jpg" -resize 1240x -quality 92 "$PUB/cartoes/proposta-pdf.jpg"
echo pronto
