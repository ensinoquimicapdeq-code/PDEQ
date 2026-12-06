import type { Question, Topic } from '../types'

export const topics: Topic[] = [
  {
    id: 'solucoes',
    area: 'fisico-quimica',
    title: 'Soluções e concentração',
    summary: 'Calcular concentração comum e em mol/L e planejar uma diluição.',
    inPractice: 'Preparar e diluir soluções é a tarefa mais comum de quem trabalha em laboratório de controle de qualidade.',
    simulation: 'massa-molar',
    sections: [
      {
        title: 'Soluto e solvente',
        blocks: [
          {
            kind: 'p',
            text: 'Uma **solução** é uma mistura homogênea. O **soluto** é o que se dissolve, em geral em menor quantidade, e o **solvente** é o que dissolve. Na água com açúcar, a água é o solvente.',
          },
        ],
      },
      {
        title: 'Formas de expressar concentração',
        blocks: [
          { kind: 'formula', text: 'C = m / V', caption: 'Concentração comum, em g/L (massa de soluto em gramas, volume da solução em litros)' },
          { kind: 'formula', text: 'M = n / V', caption: 'Concentração em quantidade de matéria, em mol/L' },
          {
            kind: 'example',
            title: 'Quanto NaCl pesar para 2 L de solução 0,5 mol/L? (M do NaCl = 58,5 g/mol)',
            steps: ['n = M × V = 0,5 × 2 = 1 mol', 'm = n × massa molar = 1 × 58,5', 'm = 58,5 g de NaCl'],
          },
          {
            kind: 'key',
            text: 'O volume na fórmula é o da solução pronta, não o do solvente. Por isso se dissolve o soluto e depois se completa o volume no balão volumétrico.',
          },
        ],
      },
      {
        title: 'Diluição',
        blocks: [
          {
            kind: 'p',
            text: 'Ao adicionar solvente, a quantidade de soluto não muda: só o volume aumenta. Por isso o produto concentração × volume é o mesmo antes e depois.',
          },
          { kind: 'formula', text: 'C₁ · V₁ = C₂ · V₂' },
          {
            kind: 'example',
            title: 'Diluir 50 mL de solução 1 mol/L até 0,2 mol/L',
            steps: [
              '1 × 50 = 0,2 × V₂',
              'V₂ = 250 mL (volume final)',
              'Água a adicionar: 250 − 50 = 200 mL',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'termoquimica',
    area: 'fisico-quimica',
    title: 'Termoquímica',
    summary: 'Classificar processos em exotérmicos ou endotérmicos e calcular ΔH pela Lei de Hess.',
    inPractice: 'Usada para dimensionar fornos, caldeiras e combustíveis e para controlar a temperatura de reatores.',
    sections: [
      {
        title: 'Calor nas reações',
        blocks: [
          {
            kind: 'p',
            text: 'A **variação de entalpia (ΔH)** mede o calor trocado numa reação à pressão constante.',
          },
          {
            kind: 'table',
            head: ['Processo', 'Sinal de ΔH', 'O que acontece', 'Exemplos'],
            rows: [
              ['Exotérmico', 'ΔH < 0', 'Libera calor', 'Combustão, neutralização, condensação'],
              ['Endotérmico', 'ΔH > 0', 'Absorve calor', 'Fusão do gelo, evaporação, fotossíntese'],
            ],
          },
          { kind: 'formula', text: 'CH₄ + 2 O₂ → CO₂ + 2 H₂O   ΔH = −890 kJ/mol' },
        ],
      },
      {
        title: 'Energia de ligação',
        blocks: [
          {
            kind: 'p',
            text: '**Quebrar** ligações **absorve** energia. **Formar** ligações **libera** energia. O ΔH da reação é o saldo entre as duas etapas.',
          },
          { kind: 'formula', text: 'ΔH = Σ(ligações quebradas) − Σ(ligações formadas)' },
        ],
      },
      {
        title: 'Lei de Hess',
        blocks: [
          {
            kind: 'p',
            text: 'O ΔH depende só dos estados inicial e final, não do caminho. Assim, dá para somar equações conhecidas para chegar a uma que não se mede direto. Ao inverter uma equação, troque o sinal do ΔH. Ao multiplicá-la, multiplique o ΔH.',
          },
          {
            kind: 'example',
            title: 'ΔH de C + ½ O₂ → CO',
            steps: [
              'Dado 1: C + O₂ → CO₂   ΔH = −394 kJ',
              'Dado 2: CO + ½ O₂ → CO₂   ΔH = −283 kJ',
              'Mantenha o 1 e inverta o 2: CO₂ → CO + ½ O₂   ΔH = +283 kJ',
              'Somando: C + ½ O₂ → CO   ΔH = −394 + 283 = −111 kJ',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'cinetica',
    area: 'fisico-quimica',
    title: 'Cinética química',
    summary: 'Explicar o que acelera ou retarda uma reação e calcular velocidade média.',
    inPractice: 'Controlar velocidade é decidir temperatura, moagem e catalisador num processo industrial, ou conservar um alimento.',
    sections: [
      {
        title: 'Velocidade de uma reação',
        blocks: [
          {
            kind: 'p',
            text: 'A velocidade média mede quanto a concentração de uma substância muda por unidade de tempo.',
          },
          { kind: 'formula', text: 'v = |Δ[ ]| / Δt', caption: 'Em mol/(L·s) ou mol/(L·min)' },
        ],
      },
      {
        title: 'Teoria das colisões',
        blocks: [
          {
            kind: 'p',
            text: 'Para reagir, as partículas precisam colidir com **orientação adequada** e com energia igual ou maior que a **energia de ativação (Eₐ)**. Essas são as colisões efetivas.',
          },
        ],
      },
      {
        title: 'O que muda a velocidade',
        blocks: [
          {
            kind: 'list',
            items: [
              '**Temperatura**: mais calor, partículas mais rápidas e mais colisões efetivas. Por isso a geladeira conserva alimentos.',
              '**Concentração**: mais partículas no mesmo volume, mais colisões.',
              '**Superfície de contato**: um comprimido triturado reage mais rápido que um inteiro.',
              '**Catalisador**: oferece um caminho com energia de ativação menor. Não é consumido e não altera o ΔH.',
            ],
          },
          {
            kind: 'key',
            text: 'O catalisador acelera a reação direta e a inversa igualmente. Ele faz o sistema chegar mais rápido ao mesmo resultado, sem mudar quanto de produto se forma no equilíbrio.',
          },
        ],
      },
    ],
  },
  {
    id: 'equilibrio-ph',
    area: 'fisico-quimica',
    title: 'Equilíbrio químico e pH',
    summary: 'Escrever a constante de equilíbrio, prever deslocamentos e calcular pH.',
    inPractice: 'O pH é medido em tratamento de água, alimentos, cosméticos e efluentes; o equilíbrio define o rendimento de processos como a síntese da amônia.',
    simulation: 'titulacao',
    sections: [
      {
        title: 'Equilíbrio dinâmico',
        blocks: [
          {
            kind: 'p',
            text: 'Numa reação reversível, o equilíbrio é atingido quando a velocidade da reação direta se iguala à da inversa. As reações continuam, mas as concentrações ficam constantes.',
          },
          { kind: 'formula', text: 'aA + bB ⇌ cC + dD     Kc = [C]ᶜ[D]ᵈ / [A]ᵃ[B]ᵇ' },
          {
            kind: 'p',
            text: 'Sólidos e líquidos puros não entram na expressão de Kc.',
          },
        ],
      },
      {
        title: 'Princípio de Le Chatelier',
        blocks: [
          {
            kind: 'p',
            text: 'Quando uma perturbação atinge o equilíbrio, o sistema se desloca no sentido que diminui essa perturbação.',
          },
          {
            kind: 'list',
            items: [
              '**Adicionar um reagente** desloca para os produtos. Retirar um produto também.',
              '**Aumentar a pressão** desloca para o lado com menos mols de gás.',
              '**Aumentar a temperatura** favorece o sentido endotérmico.',
              '**Catalisador** não desloca o equilíbrio.',
            ],
          },
          {
            kind: 'example',
            title: 'N₂ + 3 H₂ ⇌ 2 NH₃ (ΔH < 0)',
            steps: [
              'À esquerda há 4 mols de gás; à direita, 2.',
              'Aumentar a pressão favorece a formação de NH₃.',
              'Por ser exotérmica, aumentar a temperatura desloca para os reagentes.',
            ],
          },
        ],
      },
      {
        title: 'pH e pOH',
        blocks: [
          { kind: 'formula', text: 'pH = −log [H⁺]     pOH = −log [OH⁻]     pH + pOH = 14 (a 25 °C)' },
          {
            kind: 'table',
            head: ['pH', 'Meio', 'Exemplo'],
            rows: [
              ['< 7', 'Ácido', 'Suco de limão (cerca de 2)'],
              ['7', 'Neutro', 'Água pura a 25 °C'],
              ['> 7', 'Básico', 'Sangue (7,4), água sanitária (cerca de 12)'],
            ],
          },
          {
            kind: 'key',
            text: 'A escala é logarítmica: cada unidade de pH a menos significa 10 vezes mais H⁺. Uma solução de pH 3 tem 100 vezes mais H⁺ que uma de pH 5.',
          },
        ],
      },
    ],
  },
]

export const questions: Question[] = [
  // Soluções
  {
    id: 'so-01', topic: 'solucoes', difficulty: 1,
    prompt: 'Dissolvem-se 20 g de NaOH em água até completar 500 mL de solução. Qual é a concentração comum?',
    options: ['10 g/L', '20 g/L', '40 g/L', '100 g/L'], answer: 2,
    explanation: 'C = m / V = 20 g ÷ 0,5 L = 40 g/L. Lembre de converter mL para L.',
  },
  {
    id: 'so-02', topic: 'solucoes', difficulty: 1,
    prompt: 'Uma solução tem 0,2 mol de soluto em 400 mL. Qual é a concentração em mol/L?',
    options: ['0,05 mol/L', '0,08 mol/L', '0,5 mol/L', '2 mol/L'], answer: 2,
    explanation: 'M = n / V = 0,2 mol ÷ 0,4 L = 0,5 mol/L.',
  },
  {
    id: 'so-03', topic: 'solucoes', difficulty: 2,
    prompt: '100 mL de uma solução 2 mol/L são diluídos até 400 mL. Qual é a nova concentração?',
    options: ['0,5 mol/L', '1 mol/L', '4 mol/L', '8 mol/L'], answer: 0,
    explanation: 'C₁V₁ = C₂V₂ → 2 × 100 = C₂ × 400 → C₂ = 0,5 mol/L. O volume quadruplicou, a concentração caiu a um quarto.',
  },
  {
    id: 'so-04', topic: 'solucoes', difficulty: 2,
    prompt: 'Que massa de NaCl (58,5 g/mol) é necessária para preparar 1 L de solução 0,1 mol/L?',
    options: ['0,585 g', '5,85 g', '58,5 g', '585 g'], answer: 1,
    explanation: 'n = 0,1 mol/L × 1 L = 0,1 mol. m = 0,1 × 58,5 = 5,85 g.',
  },
  {
    id: 'so-05', topic: 'solucoes', difficulty: 1,
    prompt: 'No soro caseiro (água, açúcar e sal), qual substância é o solvente?',
    options: ['Açúcar', 'Sal', 'Água', 'Açúcar e sal'], answer: 2,
    explanation: 'O solvente é quem dissolve e está em maior quantidade: a água. Açúcar e sal são solutos.',
  },
  {
    id: 'so-06', topic: 'solucoes', difficulty: 3,
    prompt: 'Quantos mL de água devem ser adicionados a 50 mL de solução 1 mol/L para obter 0,2 mol/L?',
    options: ['50 mL', '200 mL', '250 mL', '500 mL'], answer: 1,
    explanation: 'C₁V₁ = C₂V₂ → 1 × 50 = 0,2 × V₂ → V₂ = 250 mL. Esse é o volume final; a água a adicionar é 250 − 50 = 200 mL.',
  },
  // Termoquímica
  {
    id: 'tq-01', topic: 'termoquimica', difficulty: 1,
    prompt: 'A combustão do metano tem ΔH = −890 kJ/mol. Essa reação é:',
    options: ['endotérmica, absorve calor', 'exotérmica, libera calor', 'isotérmica', 'impossível de classificar'], answer: 1,
    explanation: 'ΔH negativo indica que os produtos têm menos energia que os reagentes: a diferença é liberada como calor. Reação exotérmica.',
  },
  {
    id: 'tq-02', topic: 'termoquimica', difficulty: 1,
    prompt: 'Qual destes processos é endotérmico?',
    options: ['Queima de gasolina', 'Evaporação da água', 'Neutralização de ácido com base', 'Condensação do vapor'], answer: 1,
    explanation: 'Para evaporar, a água precisa absorver calor e romper as interações entre as moléculas. Por isso o suor resfria a pele.',
  },
  {
    id: 'tq-03', topic: 'termoquimica', difficulty: 2,
    prompt: 'A Lei de Hess diz que o ΔH de uma reação:',
    options: ['depende do número de etapas', 'depende só dos estados inicial e final', 'é sempre negativo', 'muda com o uso de catalisador'], answer: 1,
    explanation: 'Entalpia é função de estado: não importa o caminho, o ΔH total é o mesmo. Por isso podemos somar equações intermediárias.',
  },
  {
    id: 'tq-04', topic: 'termoquimica', difficulty: 3,
    prompt: 'Dados C + O₂ → CO₂ (ΔH = −394 kJ) e CO + ½ O₂ → CO₂ (ΔH = −283 kJ), qual é o ΔH de C + ½ O₂ → CO?',
    options: ['−677 kJ', '−111 kJ', '+111 kJ', '+677 kJ'], answer: 1,
    explanation: 'Mantenha a primeira e inverta a segunda (ΔH = +283 kJ). Somando: −394 + 283 = −111 kJ.',
  },
  {
    id: 'tq-05', topic: 'termoquimica', difficulty: 2,
    prompt: 'A quebra de ligações químicas é um processo que:',
    options: ['libera energia', 'absorve energia', 'não envolve energia', 'só ocorre com catalisador'], answer: 1,
    explanation: 'É preciso fornecer energia para separar átomos ligados. A formação de ligações é que libera energia.',
  },
  {
    id: 'tq-06', topic: 'termoquimica', difficulty: 1,
    prompt: 'Ao dissolver NaOH em água, o frasco esquenta. Esse processo é:',
    options: ['exotérmico, com ΔH < 0', 'exotérmico, com ΔH > 0', 'endotérmico, com ΔH < 0', 'endotérmico, com ΔH > 0'], answer: 0,
    explanation: 'Se o frasco esquenta, o processo libera calor para o ambiente: exotérmico, com ΔH negativo.',
  },
  // Cinética
  {
    id: 'ci-01', topic: 'cinetica', difficulty: 1,
    prompt: 'Como um catalisador acelera uma reação?',
    options: ['Aumenta a temperatura do sistema', 'Diminui a energia de ativação', 'Aumenta o ΔH', 'Aumenta a concentração dos reagentes'], answer: 1,
    explanation: 'O catalisador oferece um caminho de reação com energia de ativação menor, então mais colisões são efetivas.',
  },
  {
    id: 'ci-02', topic: 'cinetica', difficulty: 1,
    prompt: 'Alimentos na geladeira duram mais porque:',
    options: ['a baixa temperatura diminui a velocidade das reações', 'o frio elimina todos os microrganismos', 'a geladeira retira o oxigênio', 'a pressão interna é maior'], answer: 0,
    explanation: 'Com temperatura menor, as partículas têm menos energia e há menos colisões efetivas. As reações de decomposição ficam mais lentas.',
  },
  {
    id: 'ci-03', topic: 'cinetica', difficulty: 1,
    prompt: 'Um comprimido efervescente triturado se dissolve mais rápido que um inteiro porque:',
    options: ['tem maior superfície de contato', 'tem mais massa', 'a água fica mais quente', 'perde o catalisador'], answer: 0,
    explanation: 'Triturado, o comprimido expõe mais área à água, aumentando o número de colisões por segundo.',
  },
  {
    id: 'ci-04', topic: 'cinetica', difficulty: 2,
    prompt: 'Segundo a teoria das colisões, uma colisão é efetiva quando:',
    options: ['ocorre entre moléculas iguais', 'tem orientação adequada e energia de pelo menos Eₐ', 'ocorre em temperatura ambiente', 'envolve um catalisador'], answer: 1,
    explanation: 'Não basta colidir: as partículas precisam se encontrar na orientação certa e com energia mínima igual à energia de ativação.',
  },
  {
    id: 'ci-05', topic: 'cinetica', difficulty: 2,
    prompt: 'O que um catalisador NÃO altera?',
    options: ['A velocidade da reação', 'A energia de ativação', 'O ΔH da reação', 'O caminho da reação'], answer: 2,
    explanation: 'O catalisador muda o caminho e baixa a energia de ativação, mas reagentes e produtos continuam os mesmos, então o ΔH não muda.',
  },
  {
    id: 'ci-06', topic: 'cinetica', difficulty: 2,
    prompt: 'A concentração de um reagente cai de 0,8 mol/L para 0,2 mol/L em 3 minutos. Qual é a velocidade média de consumo?',
    options: ['0,1 mol/(L·min)', '0,2 mol/(L·min)', '0,3 mol/(L·min)', '0,6 mol/(L·min)'], answer: 1,
    explanation: 'v = |Δ[ ]| / Δt = (0,8 − 0,2) / 3 = 0,6 / 3 = 0,2 mol/(L·min).',
  },
  // Equilíbrio e pH
  {
    id: 'eq-01', topic: 'equilibrio-ph', difficulty: 1,
    prompt: 'Uma solução tem [H⁺] = 10⁻³ mol/L. Qual é o pH?',
    options: ['−3', '3', '7', '11'], answer: 1,
    explanation: 'pH = −log [H⁺] = −log 10⁻³ = 3. Solução ácida.',
  },
  {
    id: 'eq-02', topic: 'equilibrio-ph', difficulty: 1,
    prompt: 'A 25 °C, uma solução com pH 4 tem pOH igual a:',
    options: ['4', '7', '10', '14'], answer: 2,
    explanation: 'pH + pOH = 14 → pOH = 14 − 4 = 10.',
  },
  {
    id: 'eq-03', topic: 'equilibrio-ph', difficulty: 2,
    prompt: 'No equilíbrio N₂ + 3 H₂ ⇌ 2 NH₃, o que acontece ao aumentar a pressão?',
    options: ['Desloca para a formação de NH₃', 'Desloca para a formação de N₂ e H₂', 'Não desloca', 'A reação para'], answer: 0,
    explanation: 'Há 4 mols de gás nos reagentes e 2 nos produtos. Aumentar a pressão favorece o lado com menos mols de gás: o de NH₃.',
  },
  {
    id: 'eq-04', topic: 'equilibrio-ph', difficulty: 2,
    prompt: 'Qual é a expressão de Kc para N₂ + 3 H₂ ⇌ 2 NH₃?',
    options: ['[NH₃] / [N₂][H₂]', '[NH₃]² / [N₂][H₂]³', '[N₂][H₂]³ / [NH₃]²', '2[NH₃] / 3[H₂]'], answer: 1,
    explanation: 'Produtos sobre reagentes, cada concentração elevada ao seu coeficiente: [NH₃]² / ([N₂] · [H₂]³).',
  },
  {
    id: 'eq-05', topic: 'equilibrio-ph', difficulty: 1,
    prompt: 'Uma solução com pH 9, a 25 °C, é:',
    options: ['ácida', 'neutra', 'básica', 'impossível de classificar'], answer: 2,
    explanation: 'Acima de 7 o meio é básico: há mais OH⁻ que H⁺.',
  },
  {
    id: 'eq-06', topic: 'equilibrio-ph', difficulty: 2,
    prompt: 'Ao adicionar um catalisador a um sistema já em equilíbrio:',
    options: ['o equilíbrio se desloca para os produtos', 'o equilíbrio se desloca para os reagentes', 'nada muda nas concentrações de equilíbrio', 'o Kc aumenta'], answer: 2,
    explanation: 'O catalisador acelera igualmente as reações direta e inversa. Ele só faz o equilíbrio ser atingido mais rápido; não desloca nem muda Kc.',
  },
  {
    id: 'eq-07', topic: 'equilibrio-ph', difficulty: 3,
    prompt: 'Quantas vezes a concentração de H⁺ numa solução de pH 3 é maior que numa de pH 5?',
    options: ['2 vezes', '10 vezes', '100 vezes', '1000 vezes'], answer: 2,
    explanation: '[H⁺] = 10⁻³ contra 10⁻⁵. A razão é 10⁻³ / 10⁻⁵ = 10² = 100 vezes.',
  },
]
