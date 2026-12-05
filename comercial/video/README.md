# Comercial Orkestra 16:9 (Remotion)

Comercial de 28,5 s em 1920×1080 e 30 fps, montado com as capturas reais da interface
(Fase 2, `comercial/capturas`, fora do git) e a locução da Fase 3 (`comercial/locucao`).
A única camada desenhada sobre as capturas são os cursores da equipe (Carla, Rafa e Bruno).

## Onde mexer

Tudo o que muda o filme fica em **`src/config.ts`**: tempos das cenas e das palavras da locução,
textos na tela, cores, câmera, cursores, capturas usadas e a lista de efeitos sonoros.
As cenas em `src/cenas` só desenham o que o config manda.

| Pasta       | O que tem                                                                                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/cenas` | Abertura (com a transição), Interface (capturas, câmera, batidas, equipe), Notebook 3D, Assinatura                                                                   |
| `src/pecas` | Cursor, Frase (destaque em serifa), Tela (enquadra uma captura), Marca (traçados oficiais), fontes                                                                   |
| `scripts`   | preparar (copia capturas, locução e fontes para `public/`), audio (trilha, efeitos, mixagem e master), juntar (vídeo + áudio), quadros (frames soltos para conferir) |

## Como gerar

Rode de `comercial/video`, com Node 22 e ffmpeg:

```bash
npm install
npm run preparar
npm run audio
npm run render
npm run juntar
```

- `npm run audio` gera a trilha original e os efeitos (sintetizados em `scripts/audio.py`, sem
  amostras de terceiros), abaixa a trilha sob a voz e masteriza em -14 LUFS e -1 dBTP.
- `npm run render` usa o Chromium do Playwright já instalado (`remotion.config.ts`); outro
  navegador: `REMOTION_CHROME=/caminho/do/chrome`.
- Resultado: `saida/orkestra_comercial_16x9.mp4` (H.264, AAC 256 kbps).
- Para ver no navegador: `npm run estudio`.
- Conferir quadros soltos: `npm run quadros -- saida/q 3.4 9.6 17.9` (segundos).

## Regras que valem para qualquer ajuste

- Textos em pt-BR, sem travessão, sem emoji, sem numeração de cena.
- Só recursos que existem no sistema; nada de depoimento ou número de cliente.
- Ícones da abertura são desenhos genéricos originais (nunca logos de terceiros).
- Cores da landing e da marca: limão `#C0F05A`, verde `#6FD36A`, verde escuro `#1E7A3F`,
  preto `#0A0A0A`, off-white `#F4F4EE`; nada de roxo.
- A locução foi gerada uma vez no ElevenLabs: não regenere sem combinar antes.
