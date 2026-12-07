/*
 * Quiz da landing (§100): cinco perguntas para a dona do buffet logo abaixo do topo e, no fim, o
 * diagnóstico do atendimento, o encaixe com o Orkestra e por que ele faz sentido. O diagnóstico
 * abre depois que ela deixa nome e WhatsApp (isca, §101: domain/marketing/diagnostico); o servidor
 * recalcula com esta mesma função. Só promete o que o produto faz hoje e nunca usa número
 * inventado (estatística, nota, porcentagem).
 */

/** As quatro frentes que o Orkestra resolve, na ordem de desempate. */
export const AREAS_QUIZ = ['resposta', 'retorno', 'agenda', 'documentos'] as const;
export type AreaQuiz = (typeof AREAS_QUIZ)[number];
export type PerguntaQuizId = 'volume' | AreaQuiz;

export type OpcaoQuiz = {
  id: string;
  texto: string;
  /** 0 (resolvido) a 3 (dói muito); no volume, 0 (poucos pedidos) a 3 (muitos) */
  pontos: number;
  /** o que essa resposta revela (só nas frentes, com pontos > 0) */
  sinal?: string;
  /** no volume: como o número entra na frase ("de 11 a 30") */
  rotulo?: string;
};

export type PerguntaQuiz = { id: PerguntaQuizId; titulo: string; opcoes: OpcaoQuiz[] };

export const PERGUNTAS_QUIZ: PerguntaQuiz[] = [
  {
    id: 'volume',
    titulo: 'Quantos pedidos de orçamento chegam por mês?',
    opcoes: [
      { id: 'ate-10', texto: 'Até 10', pontos: 0, rotulo: 'até 10' },
      { id: '11-30', texto: 'De 11 a 30', pontos: 1, rotulo: 'de 11 a 30' },
      { id: '31-60', texto: 'De 31 a 60', pontos: 2, rotulo: 'de 31 a 60' },
      { id: 'mais-60', texto: 'Mais de 60', pontos: 3, rotulo: 'mais de 60' },
    ],
  },
  {
    id: 'resposta',
    titulo: 'Quando alguém pergunta o preço no WhatsApp, em quanto tempo recebe o valor?',
    opcoes: [
      { id: 'na-hora', texto: 'Na hora, mesmo à noite e no fim de semana', pontos: 0 },
      {
        id: 'horario',
        texto: 'Rápido, mas só no horário comercial',
        pontos: 1,
        sinal: 'Fora do horário, o cliente espera até o dia seguinte para saber o preço.',
      },
      {
        id: 'horas',
        texto: 'Algumas horas depois',
        pontos: 2,
        sinal:
          'Quem pede orçamento costuma chamar mais de um buffet. Algumas horas de espera bastam para ele seguir com outro.',
      },
      {
        id: 'dia-seguinte',
        texto: 'No dia seguinte, ou quando dá',
        pontos: 3,
        sinal: 'O valor chega quando o cliente já pode ter fechado com outro buffet.',
      },
    ],
  },
  {
    id: 'retorno',
    titulo: 'E quem pediu orçamento e parou de responder?',
    opcoes: [
      { id: 'lista', texto: 'Tenho uma lista e chamo de novo no dia certo', pontos: 0 },
      {
        id: 'uma-vez',
        texto: 'Mando uma mensagem e paro por aí',
        pontos: 1,
        sinal: 'Um retorno só deixa de fora quem ainda estava decidindo.',
      },
      {
        id: 'quando-lembro',
        texto: 'Chamo de novo quando lembro',
        pontos: 2,
        sinal: 'O retorno depende da sua memória, e quem estava quase fechando esfria.',
      },
      {
        id: 'fica',
        texto: 'Fica por isso mesmo, não sobra tempo',
        pontos: 3,
        sinal: 'Pedidos que já chegaram até você ficam sem resposta e viram festa de outro buffet.',
      },
    ],
  },
  {
    id: 'agenda',
    titulo: 'Onde ficam as datas e as pré-reservas?',
    opcoes: [
      { id: 'sistema', texto: 'Num sistema que toda a equipe vê', pontos: 0 },
      {
        id: 'planilha',
        texto: 'Numa planilha ou no Google Agenda',
        pontos: 1,
        sinal: 'Confirmar uma data depende de alguém ter atualizado a planilha antes.',
      },
      {
        id: 'caderno',
        texto: 'No caderno',
        pontos: 2,
        sinal: 'Para dizer se a data está livre, alguém precisa estar com o caderno na mão.',
      },
      {
        id: 'varios',
        texto: 'Em vários lugares: caderno, conversas e cabeça',
        pontos: 3,
        sinal:
          'Com a data anotada em vários lugares, pré-reserva esquecida e sábado vendido duas vezes viram risco real.',
      },
    ],
  },
  {
    id: 'documentos',
    titulo: 'Como saem a proposta, o contrato e o controle das parcelas?',
    opcoes: [
      { id: 'sistema', texto: 'Num sistema, com contrato assinado online', pontos: 0 },
      {
        id: 'word',
        texto: 'Proposta e contrato no Word, parcelas na planilha',
        pontos: 1,
        sinal: 'Cada proposta e cada contrato são refeitos à mão, festa por festa.',
      },
      {
        id: 'papel',
        texto: 'Contrato impresso e parcelas no caderno',
        pontos: 2,
        sinal: 'Papel e caderno tomam tempo e deixam difícil saber quem está em dia.',
      },
      {
        id: 'whatsapp',
        texto: 'Muita coisa combinada só pelo WhatsApp',
        pontos: 3,
        sinal:
          'Sem contrato e sem controle das parcelas, o combinado fica frágil para você e para o cliente.',
      },
    ],
  },
];

/** O que o Orkestra faz em cada frente (só o que existe hoje no produto). */
export const SOLUCOES_QUIZ: Record<AreaQuiz, { titulo: string; solucao: string }> = {
  resposta: {
    titulo: 'Responder na hora, sem estar no celular',
    solucao:
      'No seu link de orçamento, o cliente escolhe pacote, convidados e extras e vê o preço na hora, a qualquer hora. O pedido chega pronto no seu WhatsApp, com data, convidados e valor.',
  },
  retorno: {
    titulo: 'Nenhum pedido esfriando',
    solucao:
      'Cada pedido vira um card no funil. O Orkestra cria as tarefas de retorno, mostra quem precisa de resposta hoje, deixa a mensagem pronta para você enviar e avisa no celular quando o cliente esquenta.',
  },
  agenda: {
    titulo: 'Uma agenda só, sem conflito',
    solucao:
      'Turnos, espaços, bloqueios e pré-reserva com prazo numa agenda só, para toda a equipe. O link de orçamento nunca oferece uma data ocupada.',
  },
  documentos: {
    titulo: 'Proposta, contrato e parcelas no lugar',
    solucao:
      'Proposta com a sua marca, na web e em PDF, contrato montado a partir da reserva e assinado pelo cliente no celular, e as parcelas de cada festa com o que está pago e o que está atrasado.',
  },
};

/** Quando nada dói: o ganho que sobra para quem já é organizado. */
const MOTIVO_ORGANIZADO = {
  area: 'resposta' as const,
  titulo: 'Vender enquanto você descansa',
  sinal: 'Hoje a resposta rápida depende de alguém estar disponível o tempo todo.',
  solucao: SOLUCOES_QUIZ.resposta.solucao,
};

export type RespostasQuiz = Partial<Record<PerguntaQuizId, string>>;

export type NivelEstado = 'organizado' | 'improviso' | 'limite';
export type NivelEncaixe = 'alto' | 'bom' | 'parcial';

export type MotivoQuiz = { area: AreaQuiz; titulo: string; sinal: string; solucao: string };

export type AvaliacaoQuiz = {
  /** soma das quatro frentes: 0 a 12 */
  pontos: number;
  estado: { nivel: NivelEstado; titulo: string; texto: string; volume: string };
  encaixe: { nivel: NivelEncaixe; titulo: string; texto: string };
  /** por que o Orkestra faz sentido: as frentes que mais pesam (até 3) */
  motivos: MotivoQuiz[];
};

const ESTADOS: Record<NivelEstado, { titulo: string; texto: string }> = {
  organizado: {
    titulo: 'Operação organizada',
    texto:
      'Seu atendimento já tem método. O ganho agora está em vender mais sem aumentar o trabalho, deixando o cliente montar o orçamento sozinho a qualquer hora.',
  },
  improviso: {
    titulo: 'Crescendo no improviso',
    texto:
      'O buffet funciona, mas depende de você estar em todo lugar ao mesmo tempo. Parte dos pedidos esfria no caminho e o trabalho manual cresce junto com as festas.',
  },
  limite: {
    titulo: 'No limite',
    texto:
      'Hoje a rotina está segurando as vendas. Pedidos esperam resposta, retornos ficam para depois e a organização das festas toma o tempo que deveria ir para vender.',
  },
};

const ENCAIXES: Record<NivelEncaixe, { titulo: string; texto: string }> = {
  alto: {
    titulo: 'Encaixe alto',
    texto: 'O Orkestra foi feito para exatamente o que você descreveu.',
  },
  bom: {
    titulo: 'Encaixe bom',
    texto: 'O Orkestra resolve os pontos que mais pesam na sua rotina hoje.',
  },
  parcial: {
    titulo: 'Encaixe parcial',
    texto:
      'Sua rotina já está bem resolvida. O Orkestra ainda ajuda a vender a qualquer hora, e vale testar com calma antes de decidir.',
  },
};

const pergunta = (id: PerguntaQuizId): PerguntaQuiz => PERGUNTAS_QUIZ.find((p) => p.id === id)!;

/** A opção escolhida (ou null se a resposta não existe). */
export function opcaoEscolhida(id: PerguntaQuizId, respostas: RespostasQuiz): OpcaoQuiz | null {
  return pergunta(id).opcoes.find((o) => o.id === respostas[id]) ?? null;
}

/** Respondeu todas as perguntas com opções que existem? */
export function quizCompleto(respostas: RespostasQuiz): boolean {
  return PERGUNTAS_QUIZ.every((p) => opcaoEscolhida(p.id, respostas) !== null);
}

function nivelEstado(pontos: number): NivelEstado {
  if (pontos <= 3) return 'organizado';
  return pontos <= 7 ? 'improviso' : 'limite';
}

/** Encaixe: quanto dói (0 a 12) somado ao volume (0 a 3). Muito pedido pesa mesmo organizado. */
function nivelEncaixe(pontos: number, volume: number): NivelEncaixe {
  const indice = pontos + volume;
  if (indice >= 8) return 'alto';
  return indice >= 4 ? 'bom' : 'parcial';
}

function fraseVolume(volume: OpcaoQuiz): string {
  return volume.pontos >= 2
    ? `Com ${volume.rotulo} pedidos por mês, cada atraso pesa mais: é muita festa passando pelo seu WhatsApp.`
    : `Com ${volume.rotulo} pedidos por mês, cada um conta. Nenhum pode ficar sem resposta.`;
}

/** Diagnóstico do quiz. Exige o quiz completo (ver `quizCompleto`). */
export function avaliarQuiz(respostas: RespostasQuiz): AvaliacaoQuiz {
  if (!quizCompleto(respostas)) throw new Error('Quiz incompleto.');
  const volume = opcaoEscolhida('volume', respostas)!;
  const frentes = AREAS_QUIZ.map((area) => ({ area, opcao: opcaoEscolhida(area, respostas)! }));
  const pontos = frentes.reduce((s, f) => s + f.opcao.pontos, 0);

  // as que mais doem primeiro (desempate na ordem das frentes); só as que doem
  const doendo = frentes
    .filter((f) => f.opcao.pontos > 0)
    .sort((a, b) => b.opcao.pontos - a.opcao.pontos)
    .slice(0, 3);
  const motivos: MotivoQuiz[] = doendo.length
    ? doendo.map(({ area, opcao }) => ({
        area,
        titulo: SOLUCOES_QUIZ[area].titulo,
        sinal: opcao.sinal!,
        solucao: SOLUCOES_QUIZ[area].solucao,
      }))
    : [MOTIVO_ORGANIZADO];

  const estado = nivelEstado(pontos);
  const encaixe = nivelEncaixe(pontos, volume.pontos);
  return {
    pontos,
    estado: { nivel: estado, ...ESTADOS[estado], volume: fraseVolume(volume) },
    encaixe: { nivel: encaixe, ...ENCAIXES[encaixe] },
    motivos,
  };
}

/** Todos os textos do quiz (para o teste de travessão e de número inventado). */
export function textosDoQuiz(): string[] {
  return [
    ...PERGUNTAS_QUIZ.flatMap((p) => [
      p.titulo,
      ...p.opcoes.flatMap((o) => [o.texto, o.sinal ?? '']),
    ]),
    ...Object.values(SOLUCOES_QUIZ).flatMap((s) => [s.titulo, s.solucao]),
    ...Object.values(ESTADOS).map((e) => e.texto),
    ...Object.values(ENCAIXES).map((e) => e.texto),
    MOTIVO_ORGANIZADO.titulo,
    MOTIVO_ORGANIZADO.sinal,
  ].filter(Boolean);
}
