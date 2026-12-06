import { Fragment, useState, type CSSProperties, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { figureUrl } from './catalog'
import type { Block } from './types'

/** Texto com subscritos e sobrescritos (H<sub>2</sub>O, Ca<sup>2+</sup>). */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(<su[bp]>.*?<\/su[bp]>)/g)
  return (
    <>
      {parts.map((part, i) => {
        const tag = /^<(su[bp])>(.*)<\/su[bp]>$/.exec(part)
        if (!tag) return <Fragment key={i}>{part}</Fragment>
        return tag[1] === 'sub' ? <sub key={i}>{tag[2]}</sub> : <sup key={i}>{tag[2]}</sup>
      })}
    </>
  )
}

/** As figuras foram recortadas a 2,5× do original; 0,64 deixa o texto delas do tamanho do texto da página. */
const SCALE = 0.64

type FigureBlock = Extract<Block, { img: string }>

export function Figure({ block, label }: { block: FigureBlock; label: string }) {
  const [zoomed, setZoomed] = useState(false)
  const width = Math.round(block.w * SCALE)
  const canZoom = width > 300
  return (
    <figure className={`bq-fig${zoomed ? ' is-zoomed' : ''}`}>
      <div className="bq-fig-scroll">
        <img
          src={figureUrl(block.img)}
          alt={label}
          width={block.w}
          height={block.h}
          loading="lazy"
          decoding="async"
          style={{ '--w': `${width}px` } as CSSProperties}
        />
      </div>
      {canZoom && (
        <button type="button" className="bq-fig-zoom" onClick={() => setZoomed((z) => !z)} aria-pressed={zoomed}>
          <Icon name="expand" size={14} />
          {zoomed ? 'Reduzir' : 'Ampliar'}
        </button>
      )}
    </figure>
  )
}

export function BlockView({ block }: { block: Block }) {
  if ('img' in block) {
    return <Figure block={block} label={block.alt ? 'Alternativas da questão, em figura' : 'Figura da questão'} />
  }
  return (
    <p className={block.q ? 'bq-quote' : block.eq ? 'bq-eq' : undefined}>
      <Rich text={block.t} />
    </p>
  )
}

/**
 * Enunciado em blocos. `renderItem` permite trocar um parágrafo por um controle
 * (os itens de certo/errado e de somatória são respondidos ali mesmo).
 */
export function Blocks({ blocks, renderItem }: { blocks: Block[]; renderItem?: (index: number, block: Block) => ReactNode }) {
  return (
    <>
      {blocks.map((block, i) => {
        const custom = renderItem?.(i, block)
        return custom ? <Fragment key={i}>{custom}</Fragment> : <BlockView key={i} block={block} />
      })}
    </>
  )
}
