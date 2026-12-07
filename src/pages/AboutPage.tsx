import { PageHeader } from '../components/ui'

const OBJECTIVES = [
  'Implementar uma plataforma digital voltada ao ensino de Química nos cursos técnicos do IFMA – Campus Monte Castelo.',
  'Integrar simulações, exercícios interativos, videoaulas, banco de questões e relatórios de desempenho ao planejamento das disciplinas.',
  'Avaliar o impacto da plataforma no desempenho dos estudantes em cálculos químicos, reações, estequiometria, funções inorgânicas e processos laboratoriais.',
  'Analisar o engajamento e a participação dos estudantes nas atividades da plataforma.',
  'Investigar a percepção dos docentes sobre a contribuição da ferramenta para as práticas pedagógicas.',
  'Elaborar orientações metodológicas para o uso sistemático da plataforma como ferramenta complementar.',
]

export default function AboutPage() {
  return (
    <div className="page prose-page">
      <PageHeader
        eyebrow="Sobre o projeto"
        title="PDEQ: plataforma digital no ensino técnico de Química"
        lead="Projeto de Inovação do Instituto Federal do Maranhão, Campus São Luís–Monte Castelo, com execução de outubro de 2026 a setembro de 2027."
      />

      <dl className="about-facts">
        <div>
          <dt>Identificador</dt>
          <dd className="mono">14394/2026</dd>
        </div>
        <div>
          <dt>Área prioritária do MCTI</dt>
          <dd>Ensino de Ciências</dd>
        </div>
        <div>
          <dt>Objetivo de Desenvolvimento Sustentável</dt>
          <dd>ODS 4 – Educação de qualidade</dd>
        </div>
        <div>
          <dt>Bolsa</dt>
          <dd>FAPEMA</dd>
        </div>
      </dl>

      <section className="block">
        <h2 className="block-title">Por que este projeto</h2>
        <p>
          Muitos estudantes têm dificuldade em Química por causa da abstração dos conceitos, da matemática envolvida e da
          distância entre teoria e prática. O projeto aposta numa plataforma específica para a disciplina, usada como
          complemento das aulas presenciais, para tornar o estudo mais interativo, acompanhar o desempenho e dar mais
          autonomia ao estudante.
        </p>
      </section>

      <section className="block">
        <h2 className="block-title">Objetivo geral</h2>
        <p>
          Analisar a implementação e as contribuições de uma plataforma digital específica para o ensino de Química nos
          cursos técnicos do Campus Monte Castelo, visando ao fortalecimento da aprendizagem conceitual, procedimental e
          tecnológica dos estudantes.
        </p>
      </section>

      <section className="block">
        <h2 className="block-title">Objetivos específicos</h2>
        <ol className="plain-list numbered">
          {OBJECTIVES.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ol>
      </section>

      <section className="block">
        <h2 className="block-title">Banco de questões</h2>
        <p>
          As questões de vestibular vêm de uma coletânea de Química organizada por assunto. Cada questão mostra a
          instituição que a aplicou e a página da coletânea, e o gabarito é o da própria coletânea. Questões em que o
          gabarito não combinava com o enunciado ficaram de fora. Encontrou um erro? Avise o professor da turma.
        </p>
      </section>

      <section className="block">
        <h2 className="block-title">Privacidade</h2>
        <p>
          Conteúdos, exercícios, banco de questões, simulados e simulações pedem login, mas as respostas dadas neles não
          vão para nenhum servidor: esse progresso fica guardado apenas no navegador do aparelho usado, e pode ser
          apagado a qualquer momento na página Desempenho.
        </p>
        <p>
          A conta é criada com e-mail e senha. Nela e nas Turmas ficam guardados o nome, o e-mail, o telefone e a
          turma informados no cadastro, as publicações, os comentários e as entregas de atividades. Só participantes da
          mesma turma veem o nome de cada um; e-mails, telefones e notas, só os professores da turma. Ao apagar uma turma, o professor apaga também tudo o que foi
          publicado e entregue nela.
        </p>
      </section>
    </div>
  )
}
