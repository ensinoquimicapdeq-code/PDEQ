import { useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import type { LinkItem } from './types'

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv'

/** Escolha de arquivos e links, como no composer do mural. Até 10 de cada. */
export function AttachPicker({
  files,
  onFiles,
  links,
  onLinks,
}: {
  files: File[]
  onFiles: (f: File[]) => void
  links: LinkItem[]
  onLinks: (l: LinkItem[]) => void
}) {
  const [url, setUrl] = useState('')
  const [bad, setBad] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const addLink = () => {
    const u = url.trim()
    if (!/^https?:\/\/\S+\.\S+/.test(u)) {
      setBad(true)
      return
    }
    onLinks([...links, { title: '', url: u }].slice(0, 10))
    setUrl('')
    setBad(false)
  }

  return (
    <div className="composer-attach">
      <div className="link-adder">
        <input
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setBad(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addLink()
            }
          }}
          placeholder="https://… (documento, vídeo, site)"
          aria-label="Endereço do link"
          aria-invalid={bad || undefined}
        />
        <button type="button" className="btn btn-ghost btn-small" onClick={addLink}>
          <Icon name="link" size={16} /> Adicionar link
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => input.current?.click()}>
          <Icon name="upload" size={16} /> Anexar arquivo
        </button>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={ACCEPT}
          onChange={(e) => {
            onFiles([...files, ...Array.from(e.target.files ?? [])].slice(0, 10))
            e.target.value = ''
          }}
        />
      </div>
      {bad && <p className="field-error">Cole um endereço completo, começando com https://</p>}
      {(links.length > 0 || files.length > 0) && (
        <ul className="chips-list">
          {files.map((f, i) => (
            <li key={`f${i}`} className="chip-static">
              <Icon name="paperclip" size={14} /> <span className="chip-text">{f.name}</span>
              <button type="button" aria-label={`Remover ${f.name}`} onClick={() => onFiles(files.filter((_, k) => k !== i))}>
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
          {links.map((l, i) => (
            <li key={`l${i}`} className="chip-static">
              <Icon name="link" size={14} /> <span className="chip-text">{l.url}</span>
              <button type="button" aria-label={`Remover ${l.url}`} onClick={() => onLinks(links.filter((_, k) => k !== i))}>
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="field-help">PDF, imagens, Word, PowerPoint ou Excel, até 20 MB cada.</p>
    </div>
  )
}
