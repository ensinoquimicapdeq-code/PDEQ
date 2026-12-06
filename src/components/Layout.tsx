import { Suspense, useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { DemoBar } from '../classroom/ui'
import { Icon, type IconName } from './Icon'

const NAV: Array<{ to: string; label: string; icon: IconName; end?: boolean; mobile?: false }> = [
  // No celular, o logotipo já leva à página inicial: a barra de baixo fica com cinco itens.
  { to: '/', label: 'Início', icon: 'home', end: true, mobile: false },
  { to: '/conteudos', label: 'Conteúdos', icon: 'book' },
  { to: '/simulacoes', label: 'Simulações', icon: 'flask' },
  { to: '/simulado', label: 'Simulado', icon: 'clipboard' },
  { to: '/turmas', label: 'Turmas', icon: 'users' },
  { to: '/desempenho', label: 'Desempenho', icon: 'chart' },
]

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="PDEQ, página inicial">
      <span className="logo-tile" aria-hidden="true">
        <span className="logo-z">Q</span>
      </span>
      <span className="logo-text">
        <span className="logo-name">PDEQ</span>
        <span className="logo-sub">Química no ensino técnico</span>
      </span>
    </Link>
  )
}

export function Layout() {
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
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className="top-nav-link">
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main id="conteudo" className="site-main">
        <Suspense fallback={<div className="page-loading" aria-live="polite">Carregando…</div>}>
          <Outlet />
        </Suspense>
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
            <Link to="/turmas">Turmas</Link>
            <Link to="/professores">Para professores</Link>
            <Link to="/sobre">Sobre o projeto</Link>
            <Link to="/desempenho">Meu desempenho</Link>
          </nav>
        </div>
      </footer>

      <nav aria-label="Principal" className="tab-bar no-print">
        {NAV.filter((item) => item.mobile !== false).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="tab-bar-link">
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  )
}
