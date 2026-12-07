import type { ReactNode } from 'react'
import { LogoMark } from './LogoMark'

/**
 * Marca d'água do PDEQ. Na impressão fica fixa no centro de cada página
 * (os navegadores repetem elementos `position: fixed` em todas as folhas).
 * É conteúdo, e não fundo, para sair mesmo com "gráficos de fundo" desligado.
 */
export function Watermark() {
  return (
    <div className="print-watermark" aria-hidden="true">
      <LogoMark size={280} />
      <span className="print-watermark-text">PDEQ</span>
    </div>
  )
}

/** Cabeçalho das folhas impressas: logo, título e linhas para identificação. */
export function PrintBrand({
  title,
  details,
  student,
  date,
}: {
  title: string
  /** Linha de informações abaixo do título (quantidade, áreas, data…) */
  details?: ReactNode
  /** Nome já preenchido; sem ele, fica a linha em branco */
  student?: string | null
  /** Data já preenchida; sem ela, fica a linha em branco */
  date?: string
}) {
  return (
    <header className="print-brand">
      <div className="print-brand-top">
        <div className="print-brand-logo">
          <LogoMark size={52} />
          <div>
            <p className="print-brand-name">PDEQ</p>
            <p className="print-brand-sub">Química no ensino técnico · IFMA Campus Monte Castelo</p>
          </div>
        </div>
        <div className="print-brand-title">
          <p>{title}</p>
          {details && <p className="print-brand-details">{details}</p>}
        </div>
      </div>
      <dl className="print-brand-fields">
        <div className="print-field-wide">
          <dt>Aluno(a)</dt>
          <dd>{student ?? ''}</dd>
        </div>
        <div>
          <dt>Turma</dt>
          <dd />
        </div>
        <div>
          <dt>Data</dt>
          <dd>{date ?? ''}</dd>
        </div>
      </dl>
    </header>
  )
}
