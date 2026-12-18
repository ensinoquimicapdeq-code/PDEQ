import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/ui'

const GUIDE: Array<{ title: string; text: string; where: string; to: string }> = [
  { title: 'Crie sua conta', text: 'Em Criar conta, no campo Turma, escolha “Sou professor(a)”.', where: 'Entrar', to: '/entrar' },
  { title: 'Crie a turma', text: 'Em Turmas, toque em Criar turma. O código aparece na capa: é só copiar e mandar para a turma.', where: 'Turmas', to: '/turmas' },
  { title: 'Publique no mural', text: 'Na aba Mural, escreva um aviso ou anexe um material (PDF, slides, link). Dá para fixar no topo.', where: 'Turmas', to: '/turmas' },
  { title: 'Passe uma atividade', text: 'Na aba Atividades, toque em Nova atividade, escolha as questões e o prazo. A correção é automática.', where: 'Turmas', to: '/turmas' },
  { title: 'Acompanhe a turma', text: 'Na aba Painel, veja notas, acertos por tema e quem precisa de atenção. Baixe a planilha para o diário.', where: 'Turmas', to: '/turmas' },
]

const STRATEGIES = [
  {
    name: 'Sala de aula invertida',
    when: 'Antes de um conteúdo novo',
    steps: [
      'Indique o tema da próxima aula e peça que a turma leia a aula na plataforma em casa.',
      'Peça os exercícios do tema como tarefa: o domínio de cada estudante aparece em Desempenho.',
      'Comece a aula pelas questões com mais erros e use o tempo de sala para resolver problemas.',
    ],
  },
  {
    name: 'Rotação por estações',
    when: 'Aulas de revisão ou laboratório de informática',
    steps: [
      'Divida a turma em grupos e monte três estações: simulação, exercícios e resolução no quadro com você.',
      'Na estação de simulação, proponha um desafio concreto: "encontre o volume de NaOH em que o pH passa de 7".',
      'Troque os grupos a cada 15 ou 20 minutos.',
    ],
  },
  {
    name: 'Aprendizagem baseada em problemas',
    when: 'Para conectar a Química ao curso técnico',
    steps: [
      'Parta de uma situação do eixo do curso: preparar uma solução de limpeza, dosar um reagente, controlar o pH de um efluente.',
      'Os estudantes usam a calculadora de massa molar e o balanceador para planejar e conferir as contas.',
      'Feche discutindo as escolhas e os erros mais comuns.',
    ],
  },
  {
    name: 'Simulado diagnóstico',
    when: 'No início e no fim de uma unidade',
    steps: [
      'Peça um simulado de 10 questões da área no começo da unidade.',
      'Peça o resultado impresso ou em PDF (botão "Imprimir resultado").',
      'Repita no fim da unidade e compare os acertos por tema.',
    ],
  },
]

export default function TeachersPage() {
  return (
    <div className="page prose-page">
      <PageHeader
        eyebrow="Para professores"
        title="Como usar a plataforma nas aulas"
        lead="Guia rápido para começar em cinco passos, e ideias para usar nas aulas."
      />

      <section className="block" aria-labelledby="guia">
        <h2 className="block-title" id="guia">
          Guia rápido
        </h2>
        <ol className="guide-steps">
          {GUIDE.map((g) => (
            <li key={g.title} className="guide-step">
              <h3>{g.title}</h3>
              <p>{g.text}</p>
              <Link to={g.to} className="btn-text">
                {g.where} <Icon name="arrowRight" size={14} />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="block">
        <h2 className="block-title">Para movimentar a turma</h2>
        <ul className="plain-list">
          <li>
            <strong>Quiz ao vivo</strong>: na aba Quiz da turma, monte as perguntas (ou importe uma planilha .csv) e projete no
            telão. A turma responde pelo celular, com tempo e placar.
          </li>
          <li>
            <strong>Olimpíadas</strong>: fases com datas e questões do PDEQ, para uma ou várias turmas, com pontos, ofensiva e
            ranking. Quem aparece no ranking é o estudante que escolhe aparecer. <Link to="/olimpiadas">Olimpíadas</Link>
          </li>
          <li>
            <strong>Campanhas</strong>: a programação da Semana da Química ou de um ciclo de seminários, com inscrição nas
            atividades, chamada e planilha de horas de presença. <Link to="/campanhas">Campanhas</Link>
          </li>
          <li>
            <strong>Avaliação da aula</strong>: a turma avalia cada aula de forma anônima e dá a opinião da semana; você vê o
            resumo quando há respostas suficientes.
          </li>
        </ul>
      </section>

      <section className="block">
        <h2 className="block-title">O que a turma encontra</h2>
        <ul className="plain-list">
          <li>
            <strong>Aulas curtas por tema</strong>, com exemplos resolvidos e a aplicação no curso técnico.
          </li>
          <li>
            <strong>Exercícios comentados</strong>: cada resposta mostra a explicação na hora.
          </li>
          <li>
            <strong>Simulados</strong> sorteados por área, com cronômetro opcional e correção ao final.
          </li>
          <li>
            <strong>Simulações</strong>: balanceamento, titulação com indicadores, massa molar e tabela periódica.
          </li>
          <li>
            <strong>Painel de desempenho</strong> com o domínio por tema e sugestões do que revisar.
          </li>
        </ul>
      </section>

      <section className="block">
        <h2 className="block-title">Estratégias</h2>
        <div className="strategy-grid">
          {STRATEGIES.map((s) => (
            <article key={s.name} className="strategy">
              <p className="mono strategy-when">{s.when}</p>
              <h3>{s.name}</h3>
              <ol>
                {s.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>

      <section className="block">
        <h2 className="block-title">Acompanhamento da turma</h2>
        <p>
          Em <Link to="/turmas">Turmas</Link>, crie sua conta (no campo Turma, escolha “Sou professor(a)”), crie a turma
          e avise os estudantes: ao criar a conta, eles escolhem a turma na lista, ou entram depois com o código. Lá você tem:
        </p>
        <ul className="plain-list">
          <li>
            <strong>Mural</strong> para avisos, materiais e dúvidas, com comentários e reações. A reação "Tenho dúvida"
            mostra quantos estudantes não entenderam um aviso.
          </li>
          <li>
            <strong>Atividades com prazo</strong> montadas com as questões da plataforma e corrigidas na hora da
            entrega. Entregas atrasadas ficam marcadas.
          </li>
          <li>
            <strong>Materiais</strong> (PDF, slides, links) organizados pelos temas da plataforma.
          </li>
          <li>
            <strong>Painel</strong> com notas por estudante, acerto por tema, as questões que a turma mais errou, quem
            precisa de atenção e a planilha de notas para o diário.
          </li>
        </ul>
        <p>
          Quem não usa as turmas continua podendo pedir o relatório da página{' '}
          <Link to="/desempenho">Desempenho</Link>, que cada estudante vê na própria conta.
        </p>
      </section>

      <section className="block">
        <h2 className="block-title">Sugerir conteúdo ou questão</h2>
        <p>
          Os temas e as questões ficam em arquivos de texto no repositório do projeto. O guia CONTRIBUINDO.md explica
          como incluir uma questão nova, com alternativas e explicação, e como anexar uma videoaula a um tema.
        </p>
      </section>
    </div>
  )
}
