import type { Question, Topic } from '../types'

export const topics: Topic[] = [
  {
    id: 'estrutura-atomica',
    area: 'geral',
    title: 'Estrutura atômica',
    summary: 'Identificar prótons, nêutrons e elétrons e escrever a distribuição eletrônica de um átomo.',
    inPractice: 'Base para entender a tabela periódica, as ligações e as análises espectroscópicas do laboratório.',
    simulation: 'tabela-periodica',
    sections: [
      {
        title: 'As partículas do átomo',
        blocks: [
          {
            kind: 'p',
            text: 'O átomo tem um **núcleo**, onde ficam prótons e nêutrons, e uma **eletrosfera**, onde ficam os elétrons. Quase toda a massa está no núcleo.',
          },
          {
            kind: 'table',
            head: ['Partícula', 'Onde fica', 'Carga relativa', 'Massa relativa'],
            rows: [
              ['Próton (p)', 'Núcleo', '+1', '1'],
              ['Nêutron (n)', 'Núcleo', '0', '1'],
              ['Elétron (e)', 'Eletrosfera', '−1', '1/1836'],
            ],
          },
        ],
      },
      {
        title: 'Número atômico e número de massa',
        blocks: [
          {
            kind: 'p',
            text: 'O **número atômico (Z)** é a quantidade de prótons e identifica o elemento. O **número de massa (A)** soma prótons e nêutrons.',
          },
          { kind: 'formula', text: 'A = Z + n', caption: 'n = número de nêutrons' },
          {
            kind: 'example',
            title: 'Quantos nêutrons tem o sódio-23 (Z = 11)?',
            steps: ['A = 23 e Z = 11', 'n = A − Z = 23 − 11', 'n = 12 nêutrons'],
          },
          {
            kind: 'list',
            items: [
              '**Isótopos**: mesmo Z, massas diferentes (¹²C e ¹⁴C).',
              '**Isóbaros**: mesmo A, elementos diferentes (¹⁴C e ¹⁴N).',
              '**Isótonos**: mesmo número de nêutrons (³⁷Cl e ⁴⁰Ca, ambos com 20).',
            ],
          },
        ],
      },
      {
        title: 'Íons',
        blocks: [
          {
            kind: 'p',
            text: 'Um átomo neutro tem tantos elétrons quanto prótons. Ao perder elétrons, vira **cátion** (carga positiva). Ao ganhar, vira **ânion** (carga negativa). O número de prótons não muda.',
          },
          {
            kind: 'example',
            title: 'Quantos elétrons tem o íon Mg²⁺ (Z = 12)?',
            steps: ['O átomo neutro tem 12 elétrons.', 'A carga 2+ indica que perdeu 2 elétrons.', 'Mg²⁺ tem 10 elétrons.'],
          },
        ],
      },
      {
        title: 'Distribuição eletrônica',
        blocks: [
          {
            kind: 'p',
            text: 'Os elétrons ocupam subníveis (s, p, d, f) em ordem crescente de energia, seguindo o diagrama de Linus Pauling. Cada subnível comporta no máximo: s = 2, p = 6, d = 10, f = 14.',
          },
          { kind: 'formula', text: '1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d 6p 7s 5f 6d 7p' },
          {
            kind: 'example',
            title: 'Distribuição do ferro (Z = 26)',
            steps: [
              '1s² 2s² 2p⁶ 3s² 3p⁶ 4s² 3d⁶',
              'Subnível mais energético: 3d⁶ (o último preenchido).',
              'Camada de valência: 4s² (a camada mais externa, n = 4).',
            ],
          },
          {
            kind: 'key',
            text: 'Subnível mais energético e camada de valência nem sempre coincidem. No ferro, o último preenchido é 3d, mas a camada mais externa é a 4.',
          },
        ],
      },
    ],
  },
  {
    id: 'tabela-periodica',
    area: 'geral',
    title: 'Tabela periódica',
    summary: 'Localizar um elemento pela distribuição eletrônica e comparar raio, energia de ionização e eletronegatividade.',
    inPractice: 'Ajuda a prever como um elemento reage, que tipo de ligação forma e por que metais conduzem eletricidade.',
    simulation: 'tabela-periodica',
    sections: [
      {
        title: 'Períodos e grupos',
        blocks: [
          {
            kind: 'p',
            text: 'Os elementos estão em ordem crescente de número atômico. As **linhas** são os 7 **períodos**: o número do período é o número de camadas ocupadas. As **colunas** são os 18 **grupos** (ou famílias): elementos do mesmo grupo têm propriedades químicas parecidas.',
          },
          {
            kind: 'table',
            head: ['Grupo', 'Nome da família', 'Elétrons de valência'],
            rows: [
              ['1', 'Metais alcalinos (exceto H)', '1'],
              ['2', 'Metais alcalinoterrosos', '2'],
              ['13', 'Família do boro', '3'],
              ['14', 'Família do carbono', '4'],
              ['15', 'Família do nitrogênio', '5'],
              ['16', 'Calcogênios', '6'],
              ['17', 'Halogênios', '7'],
              ['18', 'Gases nobres', '8 (He tem 2)'],
            ],
          },
        ],
      },
      {
        title: 'Como achar um elemento pela distribuição',
        blocks: [
          {
            kind: 'example',
            title: 'Onde fica o elemento 1s² 2s² 2p⁶ 3s² 3p⁵?',
            steps: [
              'Maior camada ocupada: 3 → 3º período.',
              'Elétrons na camada de valência: 3s² 3p⁵ = 7.',
              'Termina em p com 7 de valência → grupo 17 (halogênio). É o cloro.',
            ],
          },
          {
            kind: 'list',
            items: [
              '**Bloco s**: grupos 1 e 2.',
              '**Bloco p**: grupos 13 a 18.',
              '**Bloco d**: metais de transição, grupos 3 a 12.',
              '**Bloco f**: lantanídeos e actinídeos.',
            ],
          },
        ],
      },
      {
        title: 'Propriedades periódicas',
        blocks: [
          {
            kind: 'list',
            items: [
              '**Raio atômico** aumenta de cima para baixo (mais camadas) e da direita para a esquerda (menos prótons atraindo os elétrons).',
              '**Energia de ionização**, a energia para retirar um elétron, segue o sentido oposto: aumenta para cima e para a direita. Os gases nobres têm as maiores.',
              '**Eletronegatividade**, a atração por elétrons numa ligação, também aumenta para cima e para a direita. O flúor é o mais eletronegativo.',
            ],
          },
          {
            kind: 'key',
            text: 'Atalho: quanto maior o átomo, mais fácil retirar seu elétron externo. Raio e energia de ionização andam em sentidos opostos.',
          },
        ],
      },
    ],
  },
  {
    id: 'ligacoes',
    area: 'geral',
    title: 'Ligações químicas',
    summary: 'Reconhecer ligações iônicas, covalentes e metálicas e prever fórmulas e polaridade.',
    inPractice: 'Explica por que o sal conduz corrente quando dissolvido, por que óleo e água não se misturam e como funcionam fios de cobre.',
    sections: [
      {
        title: 'Regra do octeto',
        blocks: [
          {
            kind: 'p',
            text: 'Muitos átomos ficam estáveis com **8 elétrons na camada de valência**, como os gases nobres. Para chegar lá, eles transferem ou compartilham elétrons.',
          },
        ],
      },
      {
        title: 'Ligação iônica',
        blocks: [
          {
            kind: 'p',
            text: 'Ocorre em geral entre um **metal** (que perde elétrons) e um **não metal** (que ganha). Os íons formados se atraem e montam um retículo cristalino.',
          },
          {
            kind: 'example',
            title: 'Fórmula do óxido de alumínio',
            steps: [
              'Al (grupo 13) perde 3 elétrons → Al³⁺',
              'O (grupo 16) ganha 2 elétrons → O²⁻',
              'Cruzando as cargas: Al₂O₃ (2 × 3+ = 6+ e 3 × 2− = 6−).',
            ],
          },
          {
            kind: 'p',
            text: 'Compostos iônicos têm pontos de fusão altos e só conduzem corrente quando **fundidos ou dissolvidos em água**, porque aí os íons ficam livres para se mover.',
          },
        ],
      },
      {
        title: 'Ligação covalente',
        blocks: [
          {
            kind: 'p',
            text: 'Ocorre entre **não metais** (e hidrogênio), que **compartilham pares de elétrons**. Pode ser simples (H–H), dupla (O=O) ou tripla (N≡N).',
          },
          {
            kind: 'list',
            items: [
              '**Covalente polar**: entre átomos de eletronegatividades diferentes (H–Cl).',
              '**Covalente apolar**: entre átomos iguais (Cl–Cl).',
            ],
          },
          {
            kind: 'key',
            text: 'A polaridade da molécula depende também da geometria. CO₂ tem ligações polares, mas é linear e os efeitos se anulam: a molécula é apolar. H₂O é angular e polar.',
          },
        ],
      },
      {
        title: 'Ligação metálica',
        blocks: [
          {
            kind: 'p',
            text: 'Entre átomos de metais, os elétrons de valência ficam livres num "mar de elétrons" em volta dos cátions. Isso explica o brilho, a maleabilidade e a condução elétrica dos metais, inclusive no estado sólido.',
          },
        ],
      },
    ],
  },
  {
    id: 'funcoes-inorganicas',
    area: 'geral',
    title: 'Funções inorgânicas',
    summary: 'Classificar ácidos, bases, sais e óxidos, dar nomes e prever a neutralização.',
    inPractice: 'Presentes em tratamento de água, produção de fertilizantes, baterias, sabões e no controle de pH de processos.',
    sections: [
      {
        title: 'Ácidos',
        blocks: [
          {
            kind: 'p',
            text: 'Segundo Arrhenius, **ácido** é a substância que, em água, libera como único cátion o **H⁺** (na verdade H₃O⁺).',
          },
          {
            kind: 'table',
            head: ['Fórmula', 'Nome', 'Uso'],
            rows: [
              ['HCl', 'Ácido clorídrico', 'Limpeza de metais; está no suco gástrico'],
              ['H₂SO₄', 'Ácido sulfúrico', 'Baterias de automóvel, fertilizantes'],
              ['HNO₃', 'Ácido nítrico', 'Fertilizantes e explosivos'],
              ['H₃PO₄', 'Ácido fosfórico', 'Refrigerantes, fertilizantes'],
            ],
          },
          {
            kind: 'list',
            items: [
              'Ácidos sem oxigênio terminam em **-ídrico** (HCl, ácido clorídrico).',
              'Com oxigênio: **-ico** para o de mais oxigênio, **-oso** para o de menos (H₂SO₄ sulfúrico, H₂SO₃ sulfuroso).',
            ],
          },
        ],
      },
      {
        title: 'Bases',
        blocks: [
          {
            kind: 'p',
            text: '**Base** é a substância que, em água, libera como único ânion o **OH⁻** (hidroxila). O nome segue o modelo "hidróxido de + cátion".',
          },
          {
            kind: 'table',
            head: ['Fórmula', 'Nome', 'Uso'],
            rows: [
              ['NaOH', 'Hidróxido de sódio (soda cáustica)', 'Fabricação de sabão, desentupidores'],
              ['Ca(OH)₂', 'Hidróxido de cálcio (cal hidratada)', 'Construção civil, correção de solo'],
              ['Mg(OH)₂', 'Hidróxido de magnésio', 'Antiácido (leite de magnésia)'],
            ],
          },
        ],
      },
      {
        title: 'Sais e neutralização',
        blocks: [
          {
            kind: 'p',
            text: 'Ácido e base reagem formando **sal e água**. O sal reúne o cátion da base e o ânion do ácido.',
          },
          { kind: 'formula', text: 'HCl + NaOH → NaCl + H₂O' },
          { kind: 'formula', text: 'H₂SO₄ + 2 NaOH → Na₂SO₄ + 2 H₂O' },
        ],
      },
      {
        title: 'Óxidos',
        blocks: [
          {
            kind: 'p',
            text: '**Óxidos** são compostos binários em que o oxigênio é o elemento mais eletronegativo.',
          },
          {
            kind: 'list',
            items: [
              '**Óxidos ácidos** (de não metais) reagem com água formando ácidos: CO₂ + H₂O → H₂CO₃. Causam a chuva ácida (SO₃, NO₂).',
              '**Óxidos básicos** (de metais alcalinos e alcalinoterrosos) formam bases: CaO + H₂O → Ca(OH)₂.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'reacoes',
    area: 'geral',
    title: 'Reações químicas e balanceamento',
    summary: 'Classificar reações e balancear equações pela conservação dos átomos.',
    inPractice: 'Toda receita de processo industrial começa por uma equação balanceada: sem ela, não dá para calcular reagentes.',
    simulation: 'balanceamento',
    sections: [
      {
        title: 'Como reconhecer uma reação',
        blocks: [
          {
            kind: 'list',
            items: [
              'Liberação de gás (efervescência).',
              'Mudança de cor.',
              'Formação de um sólido na solução (**precipitado**).',
              'Liberação ou absorção de calor e luz.',
            ],
          },
        ],
      },
      {
        title: 'Tipos de reação',
        blocks: [
          {
            kind: 'table',
            head: ['Tipo', 'Modelo', 'Exemplo'],
            rows: [
              ['Síntese (adição)', 'A + B → AB', 'CaO + H₂O → Ca(OH)₂'],
              ['Decomposição (análise)', 'AB → A + B', 'CaCO₃ → CaO + CO₂'],
              ['Simples troca', 'A + BC → AC + B', 'Zn + CuSO₄ → ZnSO₄ + Cu'],
              ['Dupla troca', 'AB + CD → AD + CB', 'AgNO₃ + NaCl → AgCl + NaNO₃'],
            ],
          },
          {
            kind: 'p',
            text: 'Na dupla troca do exemplo, o **AgCl** é insolúvel e aparece como precipitado branco.',
          },
        ],
      },
      {
        title: 'Balanceamento',
        blocks: [
          {
            kind: 'p',
            text: 'Pela **Lei de Lavoisier**, a massa se conserva: o número de átomos de cada elemento é igual nos reagentes e nos produtos. Balancear é escolher os coeficientes que garantem isso.',
          },
          {
            kind: 'example',
            title: 'Combustão do metano: CH₄ + O₂ → CO₂ + H₂O',
            steps: [
              'Comece pelo elemento que aparece em menos substâncias: C já tem 1 de cada lado.',
              'H: 4 à esquerda, então 2 H₂O à direita.',
              'O: à direita ficam 2 (do CO₂) + 2 (das 2 H₂O) = 4, então 2 O₂.',
              'Resultado: CH₄ + 2 O₂ → CO₂ + 2 H₂O',
            ],
          },
          {
            kind: 'key',
            text: 'Nunca altere os índices das fórmulas para balancear: mudar H₂O para H₂O₂ muda a substância. Só os coeficientes mudam.',
          },
        ],
      },
    ],
  },
  {
    id: 'estequiometria',
    area: 'geral',
    title: 'Cálculos químicos e estequiometria',
    summary: 'Converter entre massa, mol, moléculas e volume e calcular quanto de produto uma reação gera.',
    inPractice: 'É o cálculo usado para dosar reagentes na indústria, preparar soluções e prever rendimento de produção.',
    simulation: 'massa-molar',
    sections: [
      {
        title: 'Mol e massa molar',
        blocks: [
          {
            kind: 'p',
            text: 'O **mol** é uma quantidade: 1 mol contém **6,02 × 10²³** entidades (constante de Avogadro). A **massa molar (M)** é a massa de 1 mol, em g/mol, e soma as massas atômicas da fórmula.',
          },
          {
            kind: 'example',
            title: 'Massa molar da água (H = 1, O = 16)',
            steps: ['H₂O = 2 × 1 + 16', 'M = 18 g/mol'],
          },
          { kind: 'formula', text: 'n = m / M', caption: 'n em mol, m em gramas, M em g/mol' },
          {
            kind: 'p',
            text: 'Para gases nas condições normais (0 °C e 1 atm), 1 mol ocupa cerca de **22,4 L**.',
          },
        ],
      },
      {
        title: 'Roteiro do cálculo estequiométrico',
        blocks: [
          {
            kind: 'list',
            ordered: true,
            items: [
              'Escreva e balanceie a equação.',
              'Leia a proporção em mol pelos coeficientes.',
              'Converta o dado do problema para mol.',
              'Aplique a proporção e converta para a unidade pedida.',
            ],
          },
          {
            kind: 'example',
            title: 'Quantos gramas de água se formam com 4 g de H₂?',
            steps: [
              '2 H₂ + O₂ → 2 H₂O: 2 mol de H₂ dão 2 mol de H₂O.',
              '4 g de H₂ ÷ 2 g/mol = 2 mol de H₂.',
              '2 mol de H₂ → 2 mol de H₂O.',
              '2 mol × 18 g/mol = 36 g de água.',
            ],
          },
        ],
      },
      {
        title: 'Reagente limitante, pureza e rendimento',
        blocks: [
          {
            kind: 'list',
            items: [
              '**Reagente limitante** é o que acaba primeiro e define quanto produto se forma. O outro sobra (está em excesso).',
              '**Pureza**: se o reagente tem 80% de pureza, só 80% da massa reage.',
              '**Rendimento** = (quantidade obtida ÷ quantidade teórica) × 100%.',
            ],
          },
        ],
      },
    ],
  },
]

export const questions: Question[] = [
  // Estrutura atômica
  {
    id: 'ea-01', topic: 'estrutura-atomica', difficulty: 1,
    prompt: 'Um átomo de cloro tem número atômico 17 e número de massa 35. Quantos nêutrons ele tem?',
    options: ['17', '18', '35', '52'], answer: 1,
    explanation: 'n = A − Z = 35 − 17 = 18 nêutrons.',
  },
  {
    id: 'ea-02', topic: 'estrutura-atomica', difficulty: 1,
    prompt: 'Isótopos de um mesmo elemento têm em comum o número de:',
    options: ['nêutrons', 'massa', 'prótons', 'elétrons na camada de valência de um íon'], answer: 2,
    explanation: 'Isótopos são átomos do mesmo elemento: mesmo número de prótons (Z), mas números de massa diferentes.',
  },
  {
    id: 'ea-03', topic: 'estrutura-atomica', difficulty: 2,
    prompt: 'Quantos elétrons tem o íon Ca²⁺? (Z do cálcio = 20)',
    options: ['18', '20', '22', '40'], answer: 0,
    explanation: 'O átomo neutro tem 20 elétrons. A carga 2+ indica a perda de 2 elétrons: 20 − 2 = 18.',
  },
  {
    id: 'ea-04', topic: 'estrutura-atomica', difficulty: 1,
    prompt: 'Qual é a distribuição eletrônica do sódio (Z = 11)?',
    options: ['1s² 2s² 2p⁷', '1s² 2s² 2p⁶ 3s¹', '1s² 2s² 2p⁵ 3s²', '1s² 2s⁸ 3s¹'], answer: 1,
    explanation: 'Preenchendo em ordem de energia: 1s² (2), 2s² (4), 2p⁶ (10), 3s¹ (11). O subnível p comporta no máximo 6 elétrons e o s, 2.',
  },
  {
    id: 'ea-05', topic: 'estrutura-atomica', difficulty: 2,
    prompt: 'O carbono-14 (Z = 6) e o nitrogênio-14 (Z = 7) são:',
    options: ['isótopos', 'isóbaros', 'isótonos', 'o mesmo elemento'], answer: 1,
    explanation: 'Os dois têm número de massa 14, mas números atômicos diferentes. Mesmo A e elementos diferentes: isóbaros.',
  },
  {
    id: 'ea-06', topic: 'estrutura-atomica', difficulty: 3,
    prompt: 'No ferro (Z = 26), qual é o subnível mais energético?',
    options: ['4s²', '3d⁶', '3p⁶', '4p²'], answer: 1,
    explanation: 'A distribuição é 1s² 2s² 2p⁶ 3s² 3p⁶ 4s² 3d⁶. Pela ordem de Pauling, o 3d é preenchido depois do 4s, então o mais energético é 3d⁶. O 4s² é a camada de valência.',
  },
  // Tabela periódica
  {
    id: 'tp-01', topic: 'tabela-periodica', difficulty: 2,
    prompt: 'Um elemento tem distribuição eletrônica 1s² 2s² 2p⁶ 3s² 3p⁵. Em que posição ele está na tabela?',
    options: ['2º período, grupo 15', '3º período, grupo 17', '3º período, grupo 5', '5º período, grupo 3'], answer: 1,
    explanation: 'A maior camada ocupada é a 3 (3º período) e há 7 elétrons de valência (3s² 3p⁵), o que corresponde ao grupo 17, dos halogênios. É o cloro.',
  },
  {
    id: 'tp-02', topic: 'tabela-periodica', difficulty: 2,
    prompt: 'Qual destes átomos tem o maior raio atômico?',
    options: ['Na', 'Mg', 'Cl', 'K'], answer: 3,
    explanation: 'O raio aumenta de cima para baixo no grupo e da direita para a esquerda no período. O potássio está no grupo 1 e no 4º período, abaixo do sódio.',
  },
  {
    id: 'tp-03', topic: 'tabela-periodica', difficulty: 1,
    prompt: 'Qual é o elemento mais eletronegativo da tabela periódica?',
    options: ['Oxigênio', 'Cloro', 'Flúor', 'Hélio'], answer: 2,
    explanation: 'A eletronegatividade cresce para cima e para a direita, sem contar os gases nobres. O flúor está no topo do grupo 17.',
  },
  {
    id: 'tp-04', topic: 'tabela-periodica', difficulty: 1,
    prompt: 'Como se chamam os elementos do grupo 2?',
    options: ['Metais alcalinos', 'Metais alcalinoterrosos', 'Calcogênios', 'Halogênios'], answer: 1,
    explanation: 'Grupo 1: metais alcalinos. Grupo 2: metais alcalinoterrosos (Be, Mg, Ca, Sr, Ba, Ra). Calcogênios são o grupo 16 e halogênios, o 17.',
  },
  {
    id: 'tp-05', topic: 'tabela-periodica', difficulty: 2,
    prompt: 'Qual destes elementos tem a maior primeira energia de ionização?',
    options: ['Li', 'Na', 'K', 'Ne'], answer: 3,
    explanation: 'A energia de ionização cresce para cima e para a direita. O neônio, gás nobre, tem configuração muito estável e é o mais difícil de ionizar entre as opções.',
  },
  {
    id: 'tp-06', topic: 'tabela-periodica', difficulty: 1,
    prompt: 'Elementos representativos (grupos 1, 2 e 13 a 18) de um mesmo grupo têm em comum:',
    options: ['o mesmo número de camadas', 'o mesmo número de elétrons na camada de valência', 'a mesma massa atômica', 'o mesmo número de nêutrons'], answer: 1,
    explanation: 'Mesmo grupo significa mesmo número de elétrons de valência, por isso eles têm comportamento químico parecido. O número de camadas é o que se repete no período.',
  },
  // Ligações
  {
    id: 'lq-01', topic: 'ligacoes', difficulty: 1,
    prompt: 'Que tipo de ligação existe no cloreto de sódio (NaCl)?',
    options: ['Covalente apolar', 'Covalente polar', 'Iônica', 'Metálica'], answer: 2,
    explanation: 'O sódio (metal) transfere um elétron para o cloro (não metal), formando os íons Na⁺ e Cl⁻ que se atraem: ligação iônica.',
  },
  {
    id: 'lq-02', topic: 'ligacoes', difficulty: 2,
    prompt: 'Qual é a fórmula do composto formado por magnésio (grupo 2) e nitrogênio (grupo 15)?',
    options: ['MgN', 'Mg₂N₃', 'Mg₃N₂', 'MgN₂'], answer: 2,
    explanation: 'O magnésio forma Mg²⁺ e o nitrogênio, N³⁻. Cruzando as cargas: Mg₃N₂ (3 × 2+ = 6+ e 2 × 3− = 6−).',
  },
  {
    id: 'lq-03', topic: 'ligacoes', difficulty: 3,
    prompt: 'Qual destas moléculas tem ligações polares, mas é apolar?',
    options: ['H₂O', 'NH₃', 'HCl', 'CO₂'], answer: 3,
    explanation: 'No CO₂, cada ligação C=O é polar, mas a molécula é linear (O=C=O) e os dois efeitos se anulam. H₂O e NH₃ não são lineares e ficam polares.',
  },
  {
    id: 'lq-04', topic: 'ligacoes', difficulty: 1,
    prompt: 'Na molécula de nitrogênio (N₂), os átomos estão unidos por uma ligação:',
    options: ['simples', 'dupla', 'tripla', 'iônica'], answer: 2,
    explanation: 'Cada nitrogênio tem 5 elétrons de valência e precisa de 3 para completar o octeto. Os dois compartilham 3 pares: N≡N.',
  },
  {
    id: 'lq-05', topic: 'ligacoes', difficulty: 2,
    prompt: 'Qual destes materiais conduz corrente elétrica no estado sólido?',
    options: ['Sal de cozinha', 'Açúcar', 'Fio de cobre', 'Gelo'], answer: 2,
    explanation: 'Na ligação metálica há elétrons livres que se movem mesmo no sólido. O sal só conduz fundido ou dissolvido; açúcar e gelo são moleculares.',
  },
  {
    id: 'lq-06', topic: 'ligacoes', difficulty: 1,
    prompt: 'A ligação entre H e Cl na molécula de HCl é:',
    options: ['iônica', 'covalente polar', 'covalente apolar', 'metálica'], answer: 1,
    explanation: 'Os dois são não metais e compartilham elétrons (covalente). Como o cloro é mais eletronegativo, o par fica mais perto dele: ligação polar.',
  },
  // Funções inorgânicas
  {
    id: 'fi-01', topic: 'funcoes-inorganicas', difficulty: 1,
    prompt: 'Segundo Arrhenius, uma base é a substância que, em água, libera como único ânion o:',
    options: ['H⁺', 'OH⁻', 'Cl⁻', 'O²⁻'], answer: 1,
    explanation: 'Bases de Arrhenius liberam íons hidroxila (OH⁻) em solução aquosa. Ácidos liberam H⁺.',
  },
  {
    id: 'fi-02', topic: 'funcoes-inorganicas', difficulty: 1,
    prompt: 'Qual é o nome do H₂SO₄?',
    options: ['Ácido sulfídrico', 'Ácido sulfuroso', 'Ácido sulfúrico', 'Sulfato de hidrogênio'], answer: 2,
    explanation: 'O enxofre forma dois oxiácidos: H₂SO₄ (mais oxigênio, sufixo -ico: sulfúrico) e H₂SO₃ (menos oxigênio, -oso: sulfuroso). H₂S é o ácido sulfídrico.',
  },
  {
    id: 'fi-03', topic: 'funcoes-inorganicas', difficulty: 1,
    prompt: 'Quais são os produtos da reação entre HCl e NaOH?',
    options: ['NaH e HClO', 'NaCl e H₂O', 'Na₂O e HCl', 'NaCl e H₂'], answer: 1,
    explanation: 'É uma neutralização: ácido + base → sal + água. O H⁺ do ácido e o OH⁻ da base formam H₂O, e Na⁺ com Cl⁻ formam o sal NaCl.',
  },
  {
    id: 'fi-04', topic: 'funcoes-inorganicas', difficulty: 2,
    prompt: 'O CO₂, ao reagir com a água, forma ácido carbônico. Por isso ele é classificado como óxido:',
    options: ['básico', 'ácido', 'neutro', 'anfótero'], answer: 1,
    explanation: 'Óxidos de não metais que reagem com água formando ácidos são óxidos ácidos: CO₂ + H₂O → H₂CO₃.',
  },
  {
    id: 'fi-05', topic: 'funcoes-inorganicas', difficulty: 2,
    prompt: 'Quantos hidrogênios ionizáveis tem o ácido fosfórico (H₃PO₄)?',
    options: ['1', '2', '3', '4'], answer: 2,
    explanation: 'No H₃PO₄, os três hidrogênios estão ligados a oxigênio e são ionizáveis: é um triácido. (No H₃PO₃ só dois são ionizáveis.)',
  },
  {
    id: 'fi-06', topic: 'funcoes-inorganicas', difficulty: 2,
    prompt: 'A cal virgem (CaO), usada na construção civil, reage com água formando:',
    options: ['CaCO₃', 'Ca(OH)₂', 'CaH₂', 'CaO₂'], answer: 1,
    explanation: 'CaO é um óxido básico: CaO + H₂O → Ca(OH)₂, a cal hidratada (ou cal extinta).',
  },
  // Reações
  {
    id: 'rq-01', topic: 'reacoes', difficulty: 1,
    prompt: 'A reação CaCO₃ → CaO + CO₂ é classificada como:',
    options: ['síntese', 'decomposição', 'simples troca', 'dupla troca'], answer: 1,
    explanation: 'Uma única substância se divide em duas ou mais: decomposição (ou análise). É a reação que produz cal nos fornos.',
  },
  {
    id: 'rq-02', topic: 'reacoes', difficulty: 2,
    prompt: 'Quais são os menores coeficientes inteiros que balanceiam Al + O₂ → Al₂O₃?',
    options: ['1, 1, 1', '2, 3, 1', '4, 3, 2', '4, 6, 2'], answer: 2,
    explanation: 'O oxigênio pede múltiplo comum de 2 e 3: 6 átomos, então 3 O₂ e 2 Al₂O₃. Isso dá 4 Al à direita, então 4 Al: 4 Al + 3 O₂ → 2 Al₂O₃.',
  },
  {
    id: 'rq-03', topic: 'reacoes', difficulty: 1,
    prompt: 'A Lei de Lavoisier afirma que, num sistema fechado:',
    options: ['a massa total se conserva', 'o volume se conserva', 'a energia sempre aumenta', 'as proporções em massa são sempre iguais a 1:1'], answer: 0,
    explanation: '"Na natureza nada se cria, nada se perde, tudo se transforma": a massa dos reagentes é igual à massa dos produtos.',
  },
  {
    id: 'rq-04', topic: 'reacoes', difficulty: 2,
    prompt: 'A reação Zn + 2 HCl → ZnCl₂ + H₂ é do tipo:',
    options: ['síntese', 'decomposição', 'simples troca', 'dupla troca'], answer: 2,
    explanation: 'Uma substância simples (Zn) desloca o hidrogênio de uma composta (HCl): simples troca, ou deslocamento.',
  },
  {
    id: 'rq-05', topic: 'reacoes', difficulty: 3,
    prompt: 'Na combustão completa do propano, C₃H₈ + O₂ → CO₂ + H₂O, qual é o coeficiente do O₂ depois de balancear?',
    options: ['3', '4', '5', '7'], answer: 2,
    explanation: 'C: 3 CO₂. H: 8 átomos → 4 H₂O. O à direita: 3 × 2 + 4 × 1 = 10 átomos → 5 O₂. Equação: C₃H₈ + 5 O₂ → 3 CO₂ + 4 H₂O.',
  },
  {
    id: 'rq-06', topic: 'reacoes', difficulty: 2,
    prompt: 'Ao misturar soluções de AgNO₃ e NaCl, aparece um sólido branco. Qual é esse precipitado?',
    options: ['NaNO₃', 'AgCl', 'NaCl', 'AgNO₃'], answer: 1,
    explanation: 'Na dupla troca AgNO₃ + NaCl → AgCl + NaNO₃, o cloreto de prata é insolúvel em água e precipita. O NaNO₃ fica dissolvido.',
  },
  // Estequiometria
  {
    id: 'es-01', topic: 'estequiometria', difficulty: 1,
    prompt: 'Quantos mols há em 36 g de água? (H = 1, O = 16)',
    options: ['0,5 mol', '1 mol', '2 mol', '18 mol'], answer: 2,
    explanation: 'M(H₂O) = 18 g/mol. n = m / M = 36 / 18 = 2 mol.',
  },
  {
    id: 'es-02', topic: 'estequiometria', difficulty: 1,
    prompt: 'Qual é a massa molar do CO₂? (C = 12, O = 16)',
    options: ['28 g/mol', '32 g/mol', '44 g/mol', '60 g/mol'], answer: 2,
    explanation: '12 + 2 × 16 = 44 g/mol.',
  },
  {
    id: 'es-03', topic: 'estequiometria', difficulty: 2,
    prompt: 'Na síntese da amônia, N₂ + 3 H₂ → 2 NH₃, quantos mols de NH₃ se formam a partir de 6 mol de H₂ (com N₂ em excesso)?',
    options: ['2 mol', '3 mol', '4 mol', '12 mol'], answer: 2,
    explanation: 'A proporção é 3 mol de H₂ para 2 mol de NH₃. Com 6 mol de H₂ (o dobro), formam-se 4 mol de NH₃.',
  },
  {
    id: 'es-04', topic: 'estequiometria', difficulty: 2,
    prompt: 'Qual massa de CO₂ se forma na queima completa de 16 g de metano? CH₄ + 2 O₂ → CO₂ + 2 H₂O (C = 12, H = 1, O = 16)',
    options: ['16 g', '22 g', '44 g', '88 g'], answer: 2,
    explanation: 'M(CH₄) = 16 g/mol, então 16 g = 1 mol. A proporção é 1 CH₄ : 1 CO₂, logo forma 1 mol de CO₂ = 44 g.',
  },
  {
    id: 'es-05', topic: 'estequiometria', difficulty: 1,
    prompt: 'Quantas moléculas há em 0,5 mol de uma substância?',
    options: ['3,01 × 10²³', '6,02 × 10²³', '1,20 × 10²⁴', '0,5 × 10²³'], answer: 0,
    explanation: '1 mol tem 6,02 × 10²³ moléculas. Meio mol tem a metade: 3,01 × 10²³.',
  },
  {
    id: 'es-06', topic: 'estequiometria', difficulty: 2,
    prompt: 'Um processo deveria produzir 50 g de produto, mas rendeu 40 g. Qual foi o rendimento?',
    options: ['40%', '80%', '90%', '125%'], answer: 1,
    explanation: 'Rendimento = obtido ÷ teórico × 100% = 40 ÷ 50 × 100% = 80%.',
  },
  {
    id: 'es-07', topic: 'estequiometria', difficulty: 3,
    prompt: 'Na reação 2 H₂ + O₂ → 2 H₂O, misturam-se 4 mol de H₂ e 3 mol de O₂. Qual é o reagente limitante?',
    options: ['H₂', 'O₂', 'Nenhum, estão na proporção exata', 'H₂O'], answer: 0,
    explanation: '4 mol de H₂ precisam de apenas 2 mol de O₂. Há 3 mol de O₂, então sobra 1 mol de O₂ (excesso) e o H₂ acaba primeiro: é o limitante.',
  },
]
