import { PageHeader } from '../components/ui'
import { TERMS_VERSION } from '../olympiad/logic'

/** Termo de uso das olimpíadas e dos resultados abertos. Mudou o texto? Mude também TERMS_VERSION. */
export default function TermsPage() {
  return (
    <div className="page terms">
      <PageHeader eyebrow={`Versão ${TERMS_VERSION}`} title="Termo de uso das olimpíadas" lead="O que o PDEQ guarda quando você participa, quem vê e o que você pode mudar." />

      <section>
        <h2>1. O que é</h2>
        <p>
          As olimpíadas do PDEQ são competições de Química entre turmas do IFMA, organizadas pelos professores. Cada olimpíada tem
          fases com datas, e cada fase tem questões da plataforma.
        </p>
      </section>

      <section>
        <h2>2. O que fica guardado</h2>
        <ul>
          <li>suas respostas em cada fase, se acertou e quantos pontos ganhou;</li>
          <li>os dias em que você jogou, para contar a ofensiva (dias seguidos jogando);</li>
          <li>este aceite, com data e hora, e se você tem menos de 18 anos;</li>
          <li>se tiver menos de 18, o nome do responsável que concordou com a sua participação.</li>
        </ul>
        <p>Nada disso entra na sua nota. Os dados servem só para as olimpíadas e para o professor acompanhar a turma.</p>
      </section>

      <section>
        <h2>3. Quem vê</h2>
        <ul>
          <li>
            <strong>Você</strong> vê seus pontos, sua posição e sua ofensiva.
          </li>
          <li>
            <strong>Seus professores</strong> veem os resultados dos estudantes das turmas deles.
          </li>
          <li>
            <strong>As outras turmas</strong> veem seu primeiro nome, um sobrenome, a turma, os pontos e a ofensiva no ranking e no
            mural, <strong>só se você escolher aparecer</strong>. O padrão é não aparecer.
          </li>
          <li>O ranking das turmas usa a média de todos, sem mostrar nomes.</li>
        </ul>
        <p>E-mail, telefone e notas nunca aparecem nas olimpíadas.</p>
      </section>

      <section>
        <h2>4. Estudantes com menos de 18 anos</h2>
        <p>
          Para participar, o estudante informa o nome completo do pai, mãe ou responsável e confirma que ele leu este termo e
          concorda. A escola pode pedir também o termo assinado em papel.
        </p>
      </section>

      <section>
        <h2>5. O que você pode mudar</h2>
        <ul>
          <li>sair ou entrar no ranking aberto a qualquer momento, na página da olimpíada;</li>
          <li>pedir ao professor ou à coordenação do projeto que apague seus resultados ou a sua conta.</li>
        </ul>
      </section>

      <section>
        <h2>6. Convivência</h2>
        <p>
          Responda sozinho: as olimpíadas medem o que você sabe. Respeite os colegas no mural e no ranking. O professor pode
          tirar da turma quem atrapalhar.
        </p>
      </section>

      <p className="muted">Projeto de Inovação IFMA 14394/2026 · Campus São Luís–Monte Castelo.</p>
    </div>
  )
}
