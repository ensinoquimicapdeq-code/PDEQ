import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AREA_BY_ID, TOPIC_BY_ID } from '../content'
import { useClass } from './ClassContext'
import { PostComposer, PostLinks, RichBody } from './Feed'
import type { Post } from './types'
import { Time } from './ui'

/** Materiais publicados pelo professor, agrupados por tema. */
export function MaterialsTab() {
  const { feed, isTeacher } = useClass()
  const [adding, setAdding] = useState(false)

  const groups = useMemo(() => {
    const withFiles = feed.posts.filter((p) => p.kind === 'material' || p.attachments.length > 0 || p.links.length > 0)
    const map = new Map<string, Post[]>()
    for (const p of withFiles) {
      const key = p.topic_id && TOPIC_BY_ID.has(p.topic_id) ? p.topic_id : ''
      map.set(key, [...(map.get(key) ?? []), p])
    }
    return [...map].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : TOPIC_BY_ID.get(a)!.title.localeCompare(TOPIC_BY_ID.get(b)!.title)))
  }, [feed.posts])

  return (
    <div className="tab-panel">
      {isTeacher &&
        (adding ? (
          <PostComposer forceKind="material" />
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Publicar material
          </button>
        ))}

      {groups.length === 0 && (
        <div className="empty">
          <p className="empty-title">Nenhum material publicado.</p>
          <div className="empty-body">
            <p>
              {isTeacher
                ? 'Publique PDFs, slides, roteiros de laboratório e links. Escolha o tema para que fiquem organizados aqui.'
                : 'Apostilas, slides e links que o professor publicar aparecem aqui, separados por tema.'}
            </p>
          </div>
        </div>
      )}

      {groups.map(([topicId, posts]) => {
        const topic = topicId ? TOPIC_BY_ID.get(topicId) : undefined
        return (
          <section key={topicId || 'geral'} className="material-group" data-area={topic?.area}>
            <header className="material-group-head">
              {topic ? (
                <>
                  <p className="mono material-area">{AREA_BY_ID[topic.area].short}</p>
                  <h2>{topic.title}</h2>
                  <Link to={`/conteudos/${topic.id}`} className="btn-text">
                    Estudar o tema na plataforma
                  </Link>
                </>
              ) : (
                <h2>Outros materiais</h2>
              )}
            </header>
            <ul className="material-list">
              {posts.map((p) => (
                <li key={p.id} className="material">
                  <p className="material-title">{p.title || 'Sem título'}</p>
                  <p className="muted">
                    {p.author.full_name} · <Time iso={p.created_at} />
                  </p>
                  {p.body && <RichBody text={p.body} />}
                  <PostLinks links={p.links} attachments={p.attachments} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
