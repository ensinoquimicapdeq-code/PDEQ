import type { Question, Topic } from '../types'

export const topics: Topic[] = [
  {
    id: 'cadeias-carbonicas',
    area: 'organica',
    title: 'Cadeias carbônicas',
    summary: 'Classificar carbonos e cadeias e ler fórmulas estruturais.',
    inPractice: 'É a linguagem para descrever combustíveis, plásticos, fármacos e alimentos.',
    sections: [
      {
        title: 'O carbono',
        blocks: [
          {
            kind: 'p',
            text: 'O carbono é **tetravalente**: faz 4 ligações. Ele forma ligações estáveis com outros carbonos, o que permite cadeias longas, ramificadas e anéis. Por isso existem milhões de compostos orgânicos.',
          },
          {
            kind: 'list',
            items: [
              '**Primário**: ligado a 1 outro carbono (ou nenhum).',
              '**Secundário**: ligado a 2 carbonos.',
              '**Terciário**: ligado a 3 carbonos.',
              '**Quaternário**: ligado a 4 carbonos.',
            ],
          },
        ],
      },
      {
        title: 'Classificação das cadeias',
        blocks: [
          {
            kind: 'table',
            head: ['Critério', 'Tipos', 'Exemplo'],
            rows: [
              ['Forma', 'Aberta (acíclica) ou fechada (cíclica)', 'Propano / ciclo-hexano'],
              ['Ramificação', 'Normal ou ramificada', 'Butano / metilpropano'],
              ['Ligações entre carbonos', 'Saturada (só simples) ou insaturada (dupla ou tripla)', 'Etano / eteno'],
              ['Átomo entre carbonos', 'Homogênea ou heterogênea (com O, N, S entre carbonos)', 'Propano / CH₃–O–CH₃'],
              ['Anel benzênico', 'Aromática ou alicíclica', 'Benzeno / ciclo-hexano'],
            ],
          },
        ],
      },
      {
        title: 'Formas de representar',
        blocks: [
          {
            kind: 'list',
            items: [
              '**Molecular**: só a quantidade de átomos (C₄H₁₀).',
              '**Estrutural condensada**: CH₃–CH₂–CH₂–CH₃.',
              '**Bastão (linha)**: cada vértice e cada ponta é um carbono; os hidrogênios ficam subentendidos.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'funcoes-organicas',
    area: 'organica',
    title: 'Funções orgânicas',
    summary: 'Reconhecer o grupo funcional e dar o nome oficial de compostos simples.',
    inPractice: 'Etanol combustível, acetona, vinagre, formol e ésteres de aroma: cada um é uma função orgânica.',
    sections: [
      {
        title: 'Hidrocarbonetos',
        blocks: [
          {
            kind: 'p',
            text: 'São formados só por carbono e hidrogênio. Formam o petróleo, o gás natural e o GLP.',
          },
          {
            kind: 'table',
            head: ['Classe', 'Ligação', 'Fórmula geral', 'Exemplo'],
            rows: [
              ['Alcano', 'Só simples', 'CₙH₂ₙ₊₂', 'Propano, C₃H₈'],
              ['Alceno', 'Uma dupla', 'CₙH₂ₙ', 'Eteno, C₂H₄'],
              ['Alcino', 'Uma tripla', 'CₙH₂ₙ₋₂', 'Etino, C₂H₂'],
            ],
          },
        ],
      },
      {
        title: 'Como montar o nome',
        blocks: [
          { kind: 'formula', text: 'prefixo + infixo + sufixo' },
          {
            kind: 'list',
            items: [
              '**Prefixo** (nº de carbonos): met (1), et (2), prop (3), but (4), pent (5), hex (6).',
              '**Infixo** (ligações): an (simples), en (dupla), in (tripla).',
              '**Sufixo** (função): o (hidrocarboneto), ol (álcool), al (aldeído), ona (cetona), oico (ácido carboxílico).',
            ],
          },
          {
            kind: 'example',
            title: 'CH₃–CH₂–OH',
            steps: ['2 carbonos: et', 'Só ligações simples: an', 'Grupo –OH: ol', 'Nome: etanol'],
          },
        ],
      },
      {
        title: 'Grupos funcionais oxigenados e nitrogenados',
        blocks: [
          {
            kind: 'table',
            head: ['Função', 'Grupo', 'Exemplo'],
            rows: [
              ['Álcool', '–OH em carbono saturado', 'Etanol (combustível)'],
              ['Aldeído', '–CHO na ponta da cadeia', 'Metanal (formol)'],
              ['Cetona', 'C=O entre dois carbonos', 'Propanona (acetona)'],
              ['Ácido carboxílico', '–COOH', 'Ácido etanoico (vinagre)'],
              ['Éster', '–COO– entre cadeias', 'Etanoato de etila (aromas)'],
              ['Éter', '–O– entre carbonos', 'Metoximetano'],
              ['Amina', '–NH₂ (derivada da amônia)', 'Metilamina'],
              ['Amida', '–CONH₂', 'Ureia'],
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'isomeria',
    area: 'organica',
    title: 'Isomeria',
    summary: 'Identificar tipos de isomeria plana e espacial.',
    inPractice: 'Isômeros podem ter efeitos muito diferentes: em fármacos, um enantiômero pode tratar e o outro não ter efeito.',
    sections: [
      {
        title: 'O que são isômeros',
        blocks: [
          {
            kind: 'p',
            text: '**Isômeros** são compostos diferentes com a **mesma fórmula molecular**. O que muda é a forma como os átomos estão arranjados.',
          },
        ],
      },
      {
        title: 'Isomeria plana',
        blocks: [
          {
            kind: 'table',
            head: ['Tipo', 'O que muda', 'Exemplo (mesma fórmula)'],
            rows: [
              ['Cadeia', 'O tipo de cadeia', 'Butano e metilpropano (C₄H₁₀)'],
              ['Posição', 'A posição de um grupo ou insaturação', 'Propan-1-ol e propan-2-ol'],
              ['Função', 'A função orgânica', 'Etanol e metoximetano (C₂H₆O)'],
              ['Metameria', 'A posição do heteroátomo', 'Metoxipropano e etoxietano'],
              ['Tautomeria', 'Equilíbrio entre duas funções', 'Enol ⇌ aldeído ou cetona'],
            ],
          },
        ],
      },
      {
        title: 'Isomeria espacial',
        blocks: [
          {
            kind: 'p',
            text: '**Geométrica (cis/trans)**: ocorre quando há dupla ligação (ou anel) e cada carbono da dupla tem dois ligantes diferentes. No but-2-eno, os CH₃ podem ficar do mesmo lado (cis) ou em lados opostos (trans).',
          },
          {
            kind: 'p',
            text: '**Óptica**: ocorre em moléculas com **carbono quiral (assimétrico)**, ligado a quatro grupos diferentes. Os dois isômeros, chamados enantiômeros, são imagens especulares um do outro e desviam a luz polarizada em sentidos opostos.',
          },
          {
            kind: 'key',
            text: 'Teste rápido para cis/trans: se algum carbono da dupla tiver dois ligantes iguais (como =CH₂), não há isomeria geométrica.',
          },
        ],
      },
    ],
  },
]

export const questions: Question[] = [
  // Cadeias carbônicas
  {
    id: 'cc-01', topic: 'cadeias-carbonicas', difficulty: 1,
    prompt: 'Quantas ligações o carbono faz nos compostos orgânicos?',
    options: ['2', '3', '4', '6'], answer: 2,
    explanation: 'O carbono tem 4 elétrons de valência e completa o octeto fazendo 4 ligações: é tetravalente.',
  },
  {
    id: 'cc-02', topic: 'cadeias-carbonicas', difficulty: 2,
    prompt: 'Como se classifica a cadeia CH₃–CH=CH–CH₃?',
    options: ['Fechada, ramificada, saturada', 'Aberta, normal, insaturada, homogênea', 'Aberta, ramificada, saturada, heterogênea', 'Aromática'], answer: 1,
    explanation: 'Não forma anel (aberta), não tem ramificação (normal), tem uma dupla entre carbonos (insaturada) e só carbonos na cadeia (homogênea).',
  },
  {
    id: 'cc-03', topic: 'cadeias-carbonicas', difficulty: 2,
    prompt: 'No metilpropano, CH₃–CH(CH₃)–CH₃, o carbono central é:',
    options: ['primário', 'secundário', 'terciário', 'quaternário'], answer: 2,
    explanation: 'O carbono central está ligado a três outros carbonos (os três CH₃): é terciário.',
  },
  {
    id: 'cc-04', topic: 'cadeias-carbonicas', difficulty: 1,
    prompt: 'A cadeia CH₃–O–CH₃ é heterogênea porque:',
    options: ['tem ligação dupla', 'tem um átomo diferente de carbono entre carbonos', 'tem ramificação', 'forma um anel'], answer: 1,
    explanation: 'O oxigênio está entre dois carbonos. Um heteroátomo dentro da cadeia a torna heterogênea.',
  },
  {
    id: 'cc-05', topic: 'cadeias-carbonicas', difficulty: 1,
    prompt: 'O benzeno (C₆H₆) tem cadeia:',
    options: ['aberta e saturada', 'alicíclica', 'aromática', 'heterogênea'], answer: 2,
    explanation: 'O anel de seis carbonos com elétrons deslocalizados (anel benzênico) caracteriza a cadeia aromática.',
  },
  {
    id: 'cc-06', topic: 'cadeias-carbonicas', difficulty: 1,
    prompt: 'Qual é a fórmula molecular do propano?',
    options: ['C₃H₆', 'C₃H₈', 'C₄H₁₀', 'C₂H₆'], answer: 1,
    explanation: 'Alcanos seguem CₙH₂ₙ₊₂. Com n = 3: C₃H₈. É o principal componente do gás de cozinha, junto com o butano.',
  },
  // Funções orgânicas
  {
    id: 'fo-01', topic: 'funcoes-organicas', difficulty: 1,
    prompt: 'Qual é o nome oficial de CH₃–CH₂–OH?',
    options: ['Metanol', 'Etanol', 'Etanal', 'Ácido etanoico'], answer: 1,
    explanation: '2 carbonos (et) + ligações simples (an) + grupo –OH (ol) = etanol.',
  },
  {
    id: 'fo-02', topic: 'funcoes-organicas', difficulty: 1,
    prompt: 'Qual grupo funcional caracteriza os ácidos carboxílicos?',
    options: ['–OH', '–CHO', '–COOH', '–NH₂'], answer: 2,
    explanation: 'O grupo carboxila (–COOH) define os ácidos carboxílicos. –OH é álcool, –CHO é aldeído e –NH₂ é amina.',
  },
  {
    id: 'fo-03', topic: 'funcoes-organicas', difficulty: 1,
    prompt: 'A acetona, usada como removedor, é a propanona. A que função ela pertence?',
    options: ['Álcool', 'Aldeído', 'Cetona', 'Éter'], answer: 2,
    explanation: 'O sufixo -ona indica cetona: carbonila (C=O) entre dois carbonos, CH₃–CO–CH₃.',
  },
  {
    id: 'fo-04', topic: 'funcoes-organicas', difficulty: 2,
    prompt: 'Qual é a fórmula geral dos alcanos?',
    options: ['CₙH₂ₙ', 'CₙH₂ₙ₊₂', 'CₙH₂ₙ₋₂', 'CₙHₙ'], answer: 1,
    explanation: 'Alcanos só têm ligações simples e o máximo de hidrogênios: CₙH₂ₙ₊₂ (metano CH₄, etano C₂H₆…).',
  },
  {
    id: 'fo-05', topic: 'funcoes-organicas', difficulty: 1,
    prompt: 'Qual ácido dá o sabor azedo ao vinagre?',
    options: ['Ácido metanoico', 'Ácido etanoico (acético)', 'Ácido cítrico', 'Ácido sulfúrico'], answer: 1,
    explanation: 'O vinagre é uma solução de ácido etanoico, CH₃COOH, conhecido como ácido acético.',
  },
  {
    id: 'fo-06', topic: 'funcoes-organicas', difficulty: 2,
    prompt: 'O composto CH₃–COO–CH₂–CH₃ pertence a que função?',
    options: ['Ácido carboxílico', 'Éter', 'Éster', 'Cetona'], answer: 2,
    explanation: 'O grupo –COO– ligando duas cadeias caracteriza os ésteres. Este é o etanoato de etila, usado como solvente e em aromas.',
  },
  {
    id: 'fo-07', topic: 'funcoes-organicas', difficulty: 2,
    prompt: 'Qual é o nome de CH₂=CH–CH₂–CH₃?',
    options: ['Butano', 'But-1-eno', 'But-2-eno', 'Propeno'], answer: 1,
    explanation: '4 carbonos (but), uma dupla (en) começando no carbono 1, contando pela ponta mais próxima da dupla: but-1-eno.',
  },
  // Isomeria
  {
    id: 'is-01', topic: 'isomeria', difficulty: 1,
    prompt: 'Etanol (CH₃–CH₂–OH) e metoximetano (CH₃–O–CH₃) são isômeros de:',
    options: ['cadeia', 'posição', 'função', 'metameria'], answer: 2,
    explanation: 'Os dois têm fórmula C₂H₆O, mas um é álcool e o outro é éter: funções diferentes.',
  },
  {
    id: 'is-02', topic: 'isomeria', difficulty: 1,
    prompt: 'Butano e metilpropano são isômeros de:',
    options: ['cadeia', 'posição', 'função', 'tautomeria'], answer: 0,
    explanation: 'Ambos são C₄H₁₀ e alcanos. Um tem cadeia normal e o outro, ramificada: isomeria de cadeia.',
  },
  {
    id: 'is-03', topic: 'isomeria', difficulty: 2,
    prompt: 'Qual destes compostos apresenta isomeria geométrica (cis/trans)?',
    options: ['Eteno', 'Propeno', 'But-1-eno', 'But-2-eno'], answer: 3,
    explanation: 'No but-2-eno, cada carbono da dupla tem um H e um CH₃: ligantes diferentes. Nos outros, um carbono da dupla é =CH₂, com dois H iguais.',
  },
  {
    id: 'is-04', topic: 'isomeria', difficulty: 2,
    prompt: 'Um carbono quiral é aquele ligado a:',
    options: ['quatro grupos iguais', 'quatro grupos diferentes', 'uma dupla ligação', 'um anel aromático'], answer: 1,
    explanation: 'Com quatro grupos diferentes, a molécula não coincide com sua imagem no espelho. Isso gera isomeria óptica.',
  },
  {
    id: 'is-05', topic: 'isomeria', difficulty: 1,
    prompt: 'Isômeros sempre têm a mesma:',
    options: ['fórmula estrutural', 'fórmula molecular', 'temperatura de ebulição', 'função orgânica'], answer: 1,
    explanation: 'É a definição de isomeria: mesma fórmula molecular, estruturas diferentes. As propriedades podem mudar bastante.',
  },
  {
    id: 'is-06', topic: 'isomeria', difficulty: 2,
    prompt: 'Propan-1-ol e propan-2-ol são isômeros de:',
    options: ['cadeia', 'posição', 'função', 'óptica'], answer: 1,
    explanation: 'Mesma cadeia e mesma função (álcool). Muda só a posição do –OH, no carbono 1 ou no 2.',
  },
]
