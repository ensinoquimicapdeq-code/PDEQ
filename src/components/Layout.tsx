import { Suspense, useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ErrorBoundary } from './ErrorBoundary'
import { DemoBar } from '../classroom/ui'
import { useAuth } from '../services/auth'
import { signInPath } from '../services/return-path'
import { classroomEnabled } from '../services/supabase'
import { Icon, type IconName } from './Icon'
import { LogoMark } from './LogoMark'

/**
 * Menu de quem entrou na conta. `wide`: só no menu do computador largo; no celular
 * e no tablet a barra fica com cinco itens.
 */
const NAV: Array<{
  to: string
  label: string
  icon: IconName
  end?: boolean
  wide?: true
}> = [
  // O logotipo já leva à página inicial, e o desempenho ganha um atalho no cabeçalho.
  { to: '/', label: 'Início', icon: 'home', end: true, wide: true },
  { to: '/conteudos', label: 'Conteúdos', icon: 'book' },
  { to: '/questoes', label: 'Questões', icon: 'list' },
  { to: '/simulacoes', label: 'Simulações', icon: 'flask' },
  { to: '/simulado', label: 'Simulado', icon: 'clipboard' },
  { to: '/turmas', label: 'Turmas', icon: 'users' },
  { to: '/olimpiadas', label: 'Olimpíadas', icon: 'trophy', wide: true },
  { to: '/desempenho', label: 'Desempenho', icon: 'chart', wide: true },
]

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}


const SUAP_URL = 'https://suap.ifma.edu.br/'
export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="PDEQ, página inicial">
      <span className="logo-mark">
        <LogoMark size={46} />
      </span>
      <span className="logo-text">
        <span className="logo-name">PDEQ</span>
        <span className="logo-sub">Química no ensino técnico</span>
      </span>
    </Link>
  )
}

export function Layout() {
  const { ready, user, signOut } = useAuth()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  // Sem servidor não há login, e o site fica todo aberto.
  const member = !classroomEnabled || Boolean(user)
  const guest = classroomEnabled && ready && !user
  const signIn = pathname === '/entrar' ? '/entrar' + search : signInPath(pathname + search)
  const items = member ? NAV : NAV.filter((item) => item.to === '/')

  return (
    <>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <ScrollToTop />
      <DemoBar />
      <header className="site-header no-print">
        <div className="site-header-inner">
          <Logo />
          <nav aria-label="Principal" className="top-nav">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="top-nav-link"
                data-wide={member ? item.wide : undefined}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-tools">
            <a href={SUAP_URL} className="header-suap" target="_blank" rel="noopener noreferrer" title="Abrir o SUAP do IFMA em nova aba">
              SUAP <Icon name="external" size={15} />
            </a>
            {member && (
              <NavLink to="/desempenho" className="header-shortcut" aria-label="Meu desempenho">
                <Icon name="chart" />
              </NavLink>
            )}
            {guest && pathname !== '/entrar' && (
              <Link to={signIn} className="btn btn-primary btn-small header-signin">
                Entrar
              </Link>
            )}
            {user && (
              <button
                type="button"
                className="header-signout"
                onClick={() => void signOut().then(() => navigate('/', { replace: true }))}
                title={`Sair (${user.name})`}
              >
                <Icon name="logout" size={20} />
                <span className="header-signout-text">Sair</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="conteudo" className="site-main">
        <ErrorBoundary resetKey={pathname}>
        <Suspense
          fallback={
            <div className="page-loading" aria-live="polite">
              Carregando…
            </div>
          }
        >
          <Outlet />
        </Suspense>
        </ErrorBoundary>
      </main>

      <footer className="site-footer no-print">
        <div className="site-footer-inner">
          <div>
            <p className="footer-title">PDEQ</p>
            <p className="footer-text">
              Projeto de Inovação 14394/2026 · IFMA Campus São Luís–Monte Castelo. Plataforma digital para o ensino de
              Química nos cursos técnicos.
            </p>
          </div>
          <nav aria-label="Rodapé" className="footer-links">
            <Link to="/questoes">Banco de questões</Link>
            <Link to="/turmas">Turmas</Link>
            <Link to="/olimpiadas">Olimpíadas</Link>
            <Link to="/campanhas">Campanhas</Link>
            <Link to="/professores">Para professores</Link>
            <Link to="/sobre">Sobre o projeto</Link>
            <Link to="/desempenho">Meu desempenho</Link>
            <Link to="/conta">Minha conta</Link>
          </nav>
        </div>
      </footer>

      <nav aria-label="Principal" className={`tab-bar no-print${member ? '' : ' tab-bar-guest'}`}>
        {(member ? NAV.filter((item) => !item.wide) : items).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="tab-bar-link">
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        {guest && (
          <NavLink to={signIn} className="tab-bar-link">
            <Icon name="key" />
            <span>Entrar</span>
          </NavLink>
        )}
      </nav>
    </>
  )
}
