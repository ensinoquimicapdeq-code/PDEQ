import type { Question, Topic } from '../types'

export const topics: Topic[] = [
  {
    id: 'vidrarias-tecnicas',
    area: 'laboratorio',
    title: 'Vidrarias e técnicas de separação',
    summary: 'Escolher a vidraria certa para cada medida e a técnica certa para cada mistura.',
    inPractice: 'Medir volumes com a precisão adequada e separar misturas é a rotina de análises químicas e de controle de qualidade.',
    simulation: 'titulacao',
    sections: [
      {
        title: 'Vidrarias e precisão',
        blocks: [
          {
            kind: 'table',
            head: ['Vidraria', 'Para que serve', 'Precisão'],
            rows: [
              ['Béquer', 'Dissolver, aquecer, transferir', 'Baixa (não mede volume)'],
              ['Erlenmeyer', 'Titulações, agitar soluções sem respingar', 'Baixa'],
              ['Proveta', 'Medir volumes aproximados', 'Média'],
              ['Pipeta graduada', 'Medir volumes variáveis', 'Boa'],
              ['Pipeta volumétrica', 'Medir um volume fixo exato', 'Alta'],
              ['Bureta', 'Adicionar volumes controlados na titulação', 'Alta'],
              ['Balão volumétrico', 'Preparar soluções de volume exato', 'Alta'],
            ],
          },
          {
            kind: 'key',
            text: 'Leia o volume na parte de baixo do menisco (a curva do líquido), com os olhos na mesma altura da marca. Olhar de cima ou de baixo causa erro de paralaxe.',
          },
        ],
      },
      {
        title: 'Separação de misturas',
        blocks: [
          {
            kind: 'table',
            head: ['Mistura', 'Técnica', 'Equipamento'],
            rows: [
              ['Sólido não dissolvido em líquido', 'Filtração', 'Funil e papel de filtro'],
              ['Líquidos que não se misturam (água e óleo)', 'Decantação', 'Funil de separação'],
              ['Sólido dissolvido em líquido, recuperando o líquido', 'Destilação simples', 'Balão, condensador'],
              ['Líquidos miscíveis com pontos de ebulição diferentes', 'Destilação fracionada', 'Coluna de fracionamento'],
              ['Sólido pesado em líquido', 'Centrifugação', 'Centrífuga'],
            ],
          },
        ],
      },
      {
        title: 'Titulação',
        blocks: [
          {
            kind: 'p',
            text: 'A titulação determina a concentração desconhecida de uma solução. Uma solução de concentração conhecida (o **titulante**, na bureta) é adicionada aos poucos à amostra (no erlenmeyer) até o **ponto de viragem** do indicador.',
          },
          { kind: 'formula', text: 'n(ácido) = n(base) no ponto de equivalência, para ácido e base monopróticos' },
        ],
      },
    ],
  },
  {
    id: 'seguranca',
    area: 'laboratorio',
    title: 'Segurança no laboratório',
    summary: 'Aplicar as regras básicas de proteção, manuseio de reagentes e descarte.',
    inPractice: 'Exigido em qualquer estágio ou emprego em laboratório, indústria química ou de alimentos.',
    sections: [
      {
        title: 'Equipamentos de proteção',
        blocks: [
          {
            kind: 'list',
            items: [
              '**EPI** (individual): jaleco de manga longa, óculos de segurança, luvas adequadas ao reagente, calçado fechado.',
              '**EPC** (coletivo): capela de exaustão, chuveiro de emergência, lava-olhos, extintor.',
            ],
          },
        ],
      },
      {
        title: 'Regras de bancada',
        blocks: [
          {
            kind: 'list',
            items: [
              'Nunca pipete com a boca: use pera ou pipetador.',
              'Para diluir ácido concentrado, **adicione o ácido à água**, devagar. Nunca o contrário: a água sobre o ácido pode ferver e espirrar.',
              'Trabalhe com voláteis e tóxicos dentro da capela.',
              'Rotule todo frasco com nome, concentração, data e responsável.',
              'Não coma, não beba e não guarde alimentos no laboratório.',
              'Ao aquecer um tubo de ensaio, aponte a boca para longe de você e dos colegas.',
            ],
          },
        ],
      },
      {
        title: 'Informação de segurança e descarte',
        blocks: [
          {
            kind: 'p',
            text: 'Antes de usar um reagente, consulte a **FDS (Ficha com Dados de Segurança)**, antes chamada FISPQ. Ela traz perigos, primeiros socorros, armazenamento e descarte. Os pictogramas de perigo do rótulo seguem o padrão GHS.',
          },
          {
            kind: 'key',
            text: 'Resíduos químicos não vão para a pia nem para o lixo comum. Separe por tipo em frascos identificados e siga o plano de descarte do laboratório.',
          },
        ],
      },
    ],
  },
]

export const questions: Question[] = [
  {
    id: 'vt-01', topic: 'vidrarias-tecnicas', difficulty: 1,
    prompt: 'Qual vidraria é a mais indicada para preparar uma solução com volume exato?',
    options: ['Béquer', 'Proveta', 'Balão volumétrico', 'Erlenmeyer'], answer: 2,
    explanation: 'O balão volumétrico tem uma única marca de aferição calibrada e garante o volume exato. Béquer e erlenmeyer não medem volume com precisão.',
  },
  {
    id: 'vt-02', topic: 'vidrarias-tecnicas', difficulty: 1,
    prompt: 'Como separar água e óleo de cozinha?',
    options: ['Filtração', 'Funil de separação (decantação)', 'Destilação simples', 'Evaporação'], answer: 1,
    explanation: 'Água e óleo não se misturam e formam duas fases. No funil de separação, a fase de baixo (água, mais densa) escoa pela torneira.',
  },
  {
    id: 'vt-03', topic: 'vidrarias-tecnicas', difficulty: 1,
    prompt: 'Como ler corretamente o volume de água numa proveta?',
    options: ['Pela parte de cima do menisco, olhando de cima', 'Pela parte de baixo do menisco, com os olhos na altura da marca', 'Pela borda que toca o vidro', 'Inclinando a proveta'], answer: 1,
    explanation: 'Para líquidos como a água, o menisco é côncavo e a leitura é feita na parte inferior, com os olhos na altura da marca para evitar erro de paralaxe.',
  },
  {
    id: 'vt-04', topic: 'vidrarias-tecnicas', difficulty: 2,
    prompt: 'Que técnica separa o sal da água do mar e ainda recupera a água?',
    options: ['Filtração', 'Decantação', 'Destilação simples', 'Centrifugação'], answer: 2,
    explanation: 'Na destilação simples, a água evapora, passa pelo condensador e é recolhida. O sal, que não evapora, fica no balão. A filtração não separa o que está dissolvido.',
  },
  {
    id: 'vt-05', topic: 'vidrarias-tecnicas', difficulty: 1,
    prompt: 'Numa titulação, a solução de concentração conhecida fica em qual vidraria?',
    options: ['Bureta', 'Béquer', 'Proveta', 'Funil de separação'], answer: 0,
    explanation: 'A bureta tem torneira e graduação precisa, o que permite adicionar o titulante gota a gota e ler o volume gasto.',
  },
  {
    id: 'vt-06', topic: 'vidrarias-tecnicas', difficulty: 3,
    prompt: 'Na titulação de 25 mL de HCl, foram gastos 20 mL de NaOH 0,1 mol/L até a viragem. Qual é a concentração do HCl?',
    options: ['0,05 mol/L', '0,08 mol/L', '0,1 mol/L', '0,125 mol/L'], answer: 1,
    explanation: 'n(NaOH) = 0,1 × 0,020 = 0,002 mol. Na proporção 1:1, n(HCl) = 0,002 mol. C = 0,002 / 0,025 = 0,08 mol/L.',
  },
  {
    id: 'sg-01', topic: 'seguranca', difficulty: 1,
    prompt: 'Como diluir ácido sulfúrico concentrado com segurança?',
    options: ['Adicionar água ao ácido de uma vez', 'Adicionar o ácido à água, devagar e agitando', 'Misturar os dois ao mesmo tempo', 'Aquecer o ácido antes'], answer: 1,
    explanation: 'A diluição libera muito calor. Despejando o ácido aos poucos na água, o calor se espalha num volume grande. Água sobre ácido pode ferver e espirrar ácido.',
  },
  {
    id: 'sg-02', topic: 'seguranca', difficulty: 1,
    prompt: 'Onde encontrar os perigos, os primeiros socorros e as formas de descarte de um reagente?',
    options: ['Na nota fiscal', 'Na FDS (antiga FISPQ)', 'No manual da balança', 'No caderno de laboratório'], answer: 1,
    explanation: 'A Ficha com Dados de Segurança (FDS), antes chamada FISPQ, é fornecida pelo fabricante e reúne essas informações.',
  },
  {
    id: 'sg-03', topic: 'seguranca', difficulty: 1,
    prompt: 'Qual destes é um equipamento de proteção coletiva (EPC)?',
    options: ['Jaleco', 'Óculos de segurança', 'Capela de exaustão', 'Luvas nitrílicas'], answer: 2,
    explanation: 'A capela protege todos no ambiente ao retirar os vapores. Jaleco, óculos e luvas são de proteção individual (EPI).',
  },
  {
    id: 'sg-04', topic: 'seguranca', difficulty: 1,
    prompt: 'Qual é o destino correto para uma solução usada de metal pesado?',
    options: ['A pia, com bastante água', 'O lixo comum', 'Um frasco de resíduo identificado, conforme o plano de descarte', 'Evaporar ao ar livre'], answer: 2,
    explanation: 'Resíduos químicos precisam ser separados e rotulados para tratamento ou descarte adequado. A pia leva o contaminante ao esgoto.',
  },
  {
    id: 'sg-05', topic: 'seguranca', difficulty: 2,
    prompt: 'Ao aquecer um líquido num tubo de ensaio, a boca do tubo deve:',
    options: ['apontar para o rosto, para observar melhor', 'ficar tampada com rolha', 'apontar para longe de você e dos colegas', 'ficar virada para baixo'], answer: 2,
    explanation: 'O líquido pode ferver de repente e ser projetado. Apontar a boca para uma direção sem pessoas evita queimaduras. Tampar o tubo pode fazê-lo estourar.',
  },
]
