/*
 * Comercial Orkestra 16:9: ÚNICO arquivo de configuração da montagem.
 * Tempos em segundos na linha do tempo final. A locução começa em VOZ_INICIO; os tempos das
 * palavras vêm de ../locucao/tempos-palavras.json (devolvidos pela própria geração no ElevenLabs).
 * Mudou algo aqui: rode `npm run render` (vídeo) e `npm run audio` (trilha, efeitos e mixagem).
 */

export const FPS = 30;
export const LARGURA = 1920;
export const ALTURA = 1080;
export const DURACAO_S = 28.5;
export const DURACAO = Math.round(DURACAO_S * FPS); // 855 quadros

/** Segundos -> quadro. */
export const q = (s: number) => Math.round(s * FPS);

/** Cores reais de src/app/globals.css (landing, §80) e da marca (src/components/marca). */
export const COR = {
  limao: '#C0F05A', // --ld-limao
  limaoMarca: '#B2F759', // símbolo e logotipo
  verde: '#6FD36A', // --ld-verde
  verdeEscuro: '#1E7A3F', // --ld-verde-escuro
  preto: '#0A0A0A', // --ld-preto
  gelo: '#F4F4EE', // --ld-gelo
  grafite: '#0C0C0C',
  branco: '#FFFFFF',
} as const;

export const FONTE = {
  titulo: 'Manrope', // ExtraBold 800 (src/server/proposta/fontes/Manrope-800.ttf)
  serif: 'Instrument Serif', // itálico, o mesmo da .ld-serif da landing
} as const;

/** Locução: 20,6 s, começa logo depois do primeiro respiro. */
export const VOZ_INICIO = 0.3;
const v = (t: number) => +(t + VOZ_INICIO).toFixed(3);

/** Palavras-chave da locução já no tempo final (s). */
export const FALA = {
  orcamentos: v(0),
  aqui: v(0.557),
  agenda: v(1.335),
  ali: v(1.753),
  tudo: v(2.496),
  espalhado: v(2.752),
  espalhadoFim: v(3.46),
  eSe: v(3.704),
  junto: v(4.621),
  juntoFim: v(5.05),
  receba: v(6.351),
  organize: v(7.93),
  acompanhe: v(9.195),
  equipeFim: v(11.006),
  venda: v(11.447),
  organize2: v(12.202),
  facaFesta: v(13.084),
  todaEquipe: v(14.338),
  telaFim: v(15.975),
  umSoLugar: v(16.091),
  todoSeuBuffet: v(17.113),
  orquestra: v(18.413),
  comece: v(19.4),
  gratisFim: v(20.573),
} as const;

/** Cenas (início e fim em s). As cenas se sobrepõem um pouco nas transições. */
export const CENA = {
  abertura: [0, 4.05],
  transicao: [3.95, 6.75],
  interface: [6.55, 16.45],
  notebook: [16.3, 18.85],
  assinatura: [18.6, DURACAO_S],
} as const;

/** Textos na tela (pt-BR, sem travessão). O destaque vai em serifa itálica. */
export const TEXTO = {
  abertura: [
    { inicio: FALA.orcamentos, antes: 'Orçamentos', destaque: 'aqui.' },
    { inicio: FALA.agenda, antes: 'Agenda', destaque: 'ali.' },
    { inicio: FALA.tudo, antes: 'Tudo', destaque: 'espalhado.' },
  ],
  pergunta: { antes: 'E se tudo ficasse', destaque: 'junto?' },
  batidas: [
    {
      inicio: FALA.venda,
      antes: '',
      destaque: 'Venda.',
      captura: 'A-048',
      foco: { x: 920, y: 700 },
      zoom: 2.3,
    },
    {
      inicio: FALA.organize2,
      antes: '',
      destaque: 'Organize.',
      captura: 'B-075',
      foco: { x: 1300, y: 330 },
      zoom: 2.6,
    },
    {
      inicio: FALA.facaFesta,
      antes: 'Faça a',
      destaque: 'festa.',
      captura: 'C-079',
      foco: { x: 800, y: 450 },
      zoom: 2.5,
    },
  ],
  equipe: { antes: 'Toda a equipe na', destaque: 'mesma tela.', inicio: FALA.todaEquipe },
  notebook: [
    { inicio: FALA.umSoLugar, antes: 'Um só', destaque: 'lugar.' },
    { inicio: FALA.todoSeuBuffet, antes: 'Todo o seu', destaque: 'buffet.' },
  ],
  assinatura: {
    botao: 'Começar meu teste grátis', // o mesmo botão da landing (src/components/marketing/secoes.tsx)
    nota: '14 dias grátis, sem cartão.',
    site: 'sistemaorkestra.com.br',
  },
} as const;

/** Pessoas da equipe (as mesmas do seed da Villa Aurora). Só os cursores são desenhados. */
export const EQUIPE = {
  carla: { nome: 'Carla', fundo: COR.limaoMarca, texto: COR.preto },
  rafa: { nome: 'Rafa', fundo: COR.verdeEscuro, texto: COR.branco },
  bruno: { nome: 'Bruno', fundo: COR.preto, texto: COR.limao },
} as const;

/**
 * Capturas reais (Fase 2): 1600x900 px CSS a 2,4x. Coordenadas abaixo em px CSS, do indice.json.
 * Nome curto 'A-050' = arquivo comercial/capturas/A/050-*.jpg (copiado para public/capturas).
 */
export const CAPTURA_CSS = { largura: 1600, altura: 900 } as const;
export const ARQUIVOS: Record<string, string> = {
  'A-015': '015-whatsapp-preenchido-foco-no-nome.jpg',
  'A-016': '016-nome-A.jpg',
  'A-017': '017-nome-An.jpg',
  'A-018': '018-nome-Ana.jpg',
  'A-019': '019-nome-Ana_.jpg',
  'A-020': '020-nome-Ana_S.jpg',
  'A-021': '021-nome-Ana_So.jpg',
  'A-022': '022-nome-Ana_Sou.jpg',
  'A-023': '023-nome-Ana_Souz.jpg',
  'A-024': '024-nome-Ana_Souza.jpg',
  'A-034': '034-adultos-20.jpg',
  'A-035': '035-adultos-30.jpg',
  'A-036': '036-adultos-40.jpg',
  'A-037': '037-adultos-50.jpg',
  'A-038': '038-adultos-60.jpg',
  'A-039': '039-adultos-70.jpg',
  'A-040': '040-adultos-80.jpg',
  'A-041': '041-adultos-90.jpg',
  'A-042': '042-adultos-100.jpg',
  'A-043': '043-adultos-110.jpg',
  'A-044': '044-adultos-120.jpg',
  'A-045': '045-adultos-130.jpg',
  'A-046': '046-adultos-140.jpg',
  'A-047': '047-adultos-150.jpg',
  'A-048': '048-total-18450-pronto-para-salvar.jpg',
  'A-049': '049-salvar-hover.jpg',
  'A-050': '050-orcamento-salvo.jpg',
  'B-051': '051-funil-ana-em-proposta.jpg',
  'B-058': '058-pre-cursor-no-card.jpg',
  'B-059': '059-pre-arrastando-8.jpg',
  'B-060': '060-pre-arrastando-16.jpg',
  'B-061': '061-pre-arrastando-24.jpg',
  'B-062': '062-folha-pre-reservar.jpg',
  'B-063': '063-folha-pre-reservar-hover.jpg',
  'B-064': '064-toast-pre-reserva-feita.jpg',
  'B-065': '065-funil-ana-em-pre-reserva.jpg',
  'B-066': '066-sino-lista-aberta.jpg',
  'B-075': '075-funil-ana-reservada.jpg',
  'C-079': '079-agenda-dia-19-aberto.jpg',
};

/** Caixas (px CSS) usadas pelos cursores, pela câmera e pelo cartão arrastado. */
export const CAIXA = {
  campoNome: { x: 613, y: 325, w: 630, h: 44 },
  mais: { x: 1195, y: 426, w: 48, h: 48 },
  salvar: { x: 1059, y: 840, w: 181, h: 48 },
  cardAnaProposta: { x: 813, y: 244, w: 230, h: 108 },
  colunaPreReserva: { x: 1063, y: 208, w: 246, h: 602 },
  confirmarPreReserva: { x: 537, y: 457, w: 527, h: 48 },
  sino: { x: 1343, y: 10, w: 44, h: 44 },
  listaAvisos: { x: 1004, y: 70, w: 382, h: 340 },
  colunaReservado: { x: 1322, y: 208, w: 246, h: 602 },
} as const;

/**
 * Roteiro da interface (tempos absolutos, s). Cada trecho troca a captura em `quadros`
 * ([s, captura]) e move a câmera (foco em px CSS e zoom; 1 = tela inteira).
 */
const nomeT0 = 6.75;
const dig = 0.075;
const maisT0 = 7.55;
const maisPasso = 0.05;
export const INTERFACE = {
  quadros: [
    [6.55, 'A-015'],
    ...['A-016', 'A-017', 'A-018', 'A-019', 'A-020', 'A-021', 'A-022', 'A-023', 'A-024'].map(
      (c, i) => [nomeT0 + i * dig, c] as const,
    ),
    ...[
      'A-034',
      'A-035',
      'A-036',
      'A-037',
      'A-038',
      'A-039',
      'A-040',
      'A-041',
      'A-042',
      'A-043',
      'A-044',
      'A-045',
      'A-046',
      'A-047',
    ].map((c, i) => [maisT0 + 0.12 + i * maisPasso * 1.4, c] as const),
    [8.6, 'A-049'],
    [8.9, 'B-051'],
    [9.3, 'B-058'],
    [9.48, 'B-059'],
    [9.62, 'B-060'],
    [9.76, 'B-061'],
    [9.9, 'B-062'],
    [10.12, 'B-063'],
    [10.3, 'B-064'],
    [10.62, 'B-065'],
    [10.95, 'B-066'],
    [14.4, 'B-075'],
  ] as ReadonlyArray<readonly [number, string]>,
  camera: [
    { t: 6.5, foco: { x: 928, y: 330 }, zoom: 2.4 },
    { t: 6.85, foco: { x: 928, y: 300 }, zoom: 1.75 },
    { t: 7.35, foco: { x: 928, y: 300 }, zoom: 1.75 },
    { t: 7.5, foco: { x: 930, y: 580 }, zoom: 1.45 },
    { t: 8.45, foco: { x: 930, y: 600 }, zoom: 1.4 },
    { t: 8.89, foco: { x: 940, y: 640 }, zoom: 1.45 },
    { t: 8.9, foco: { x: 1000, y: 420 }, zoom: 1.5 },
    { t: 9.25, foco: { x: 1000, y: 420 }, zoom: 1.35 },
    { t: 9.95, foco: { x: 1000, y: 420 }, zoom: 1.35 },
    { t: 10.15, foco: { x: 800, y: 450 }, zoom: 1.2 },
    { t: 10.55, foco: { x: 900, y: 420 }, zoom: 1.2 },
    { t: 10.85, foco: { x: 1190, y: 220 }, zoom: 1.7 },
    { t: 11.4, foco: { x: 1190, y: 220 }, zoom: 1.8 },
    { t: 14.4, foco: { x: 800, y: 450 }, zoom: 1.05 },
    { t: 16.45, foco: { x: 800, y: 450 }, zoom: 1.0 },
  ],
  /** Trechos com batidas de texto (layout dividido) entre a interface cheia. */
  batidas: [11.55, 14.45] as const,
  /** O cartão da Ana segue o cursor do Rafa no arrasto (recorte real da captura B-058). */
  arrasto: { inicio: 9.3, fim: 9.9, captura: 'B-058' },
  /** Na assinatura, a Carla passa pelo botão e clica (só o cursor; o botão é o da landing). */
  cliqueFinal: [
    { t: 22.2, x: 1700, y: 1000, clique: false },
    { t: 22.9, x: 1080, y: 640, clique: false },
    { t: 23.3, x: 1080, y: 640, clique: true },
    { t: 28.5, x: 1090, y: 650, clique: false },
  ],
  cursores: {
    carla: [
      { t: 6.55, x: 760, y: 420, clique: false },
      { t: 6.72, x: 700, y: 352, clique: true },
      { t: 7.4, x: 705, y: 356, clique: false },
      { t: 7.62, x: 1219, y: 450, clique: true },
      ...Array.from({ length: 14 }, (_, i) => ({
        t: maisT0 + 0.12 + i * maisPasso * 1.4,
        x: 1219,
        y: 450,
        clique: true,
      })),
      { t: 8.5, x: 1150, y: 866, clique: false },
      { t: 8.8, x: 1150, y: 866, clique: true },
    ],
    rafa: [
      { t: 9.02, x: 760, y: 560, clique: false },
      { t: 9.3, x: 928, y: 298, clique: true },
      { t: 9.9, x: 1186, y: 328, clique: false },
      { t: 10.12, x: 800, y: 481, clique: false },
      { t: 10.28, x: 800, y: 481, clique: true },
      { t: 10.6, x: 760, y: 600, clique: false },
    ],
    bruno: [
      { t: 10.45, x: 1500, y: 300, clique: false },
      { t: 10.9, x: 1365, y: 32, clique: true },
      { t: 11.4, x: 1330, y: 120, clique: false },
    ],
  },
  /** "Toda a equipe na mesma tela": os três ao mesmo tempo sobre o funil (B-075). */
  equipe: {
    carla: [
      { t: 14.45, x: 300, y: 700, clique: false },
      { t: 15.3, x: 470, y: 320, clique: false },
      { t: 16.45, x: 520, y: 380, clique: false },
    ],
    rafa: [
      { t: 14.45, x: 960, y: 820, clique: false },
      { t: 15.4, x: 930, y: 470, clique: false },
      { t: 16.45, x: 980, y: 520, clique: false },
    ],
    bruno: [
      { t: 14.45, x: 1580, y: 600, clique: false },
      { t: 15.2, x: 1420, y: 300, clique: false },
      { t: 16.45, x: 1380, y: 360, clique: false },
    ],
  },
} as const;

/** Efeitos sonoros (s): o script de áudio lê esta lista (npm run audio). */
export const EFEITOS = {
  tecla: Array.from({ length: 9 }, (_, i) => nomeT0 + i * dig),
  clique: [
    6.72,
    7.62,
    ...Array.from({ length: 14 }, (_, i) => maisT0 + 0.12 + i * maisPasso * 1.4),
    8.8,
    9.3,
    10.28,
    10.9,
    23.3,
  ],
  soltar: [9.9],
  aviso: [10.3, 10.95],
  passagem: [3.95, 6.45, 11.5, 14.4, 16.25, 18.55],
  marca: [FALA.orquestra],
} as const;
