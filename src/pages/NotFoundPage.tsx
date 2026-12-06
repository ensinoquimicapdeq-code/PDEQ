import { ButtonLink, EmptyState } from '../components/ui'

export default function NotFoundPage() {
  return (
    <div className="page">
      <EmptyState title="Essa página não existe.">
        <p>O endereço pode ter sido digitado errado ou o conteúdo mudou de lugar.</p>
        <ButtonLink to="/conteudos" icon="arrowRight">
          Ver os conteúdos
        </ButtonLink>
      </EmptyState>
    </div>
  )
}
