import { Fragment, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { AREA_BY_ID, TOPICS, TOPIC_BY_ID } from '../content'
import { useClass } from './ClassContext'
import { statusOf } from './analytics'
import {
  REACTIONS,
  REACTION_LABEL,
  type Assignment,
  type Attachment,
  type Comment,
  type LinkItem,
  type Post,
  type PostKind,
} from './types'
import { Avatar, ErrorNote, Time } from './ui'
import { formatDue, useAction } from './hooks'

const URL_RE = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g

/** Texto com quebras de linha preservadas e endereços clicáveis. */
export function RichBody({ text }: { text: string }) {
  return (
    <p className="post-body">
      {text.split(URL_RE).map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer">
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </p>
  )
}

function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

function AttachmentLink({ file }: { file: Attachment }) {
  const { api } = useClass()
  const [error, setError] = useState<string | null>(null)
  const open = async () => {
    setError(null)
    // Abre a aba antes do await para o navegador não bloquear como pop-up.
    const tab = window.open('', '_blank')
    try {
      const url = await api.fileUrl(file.path)
      if (tab) tab.location.href = url
      else window.location.href = url
    } catch (e) {
      tab?.close()
      setError(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.')
    }
  }
  return (
    <li>
      <button type="button" className="attachment" onClick={open}>
        <Icon name="paperclip" size={18} />
        <span className="attachment-name">{file.name}</span>
        <span className="mono attachment-size">{fileSize(file.size)}</span>
      </button>
      {error && <ErrorNote>{error}</ErrorNote>}
    </li>
  )
}

export function PostLinks({ links, attachments }: { links: LinkItem[]; attachments: Attachment[] }) {
  if (!links.length && !attachments.length) return null
  return (
    <ul className="post-resources">
      {attachments.map((f) => (
        <AttachmentLink key={f.path} file={f} />
      ))}
      {links.map((l) => {
        const internal = l.url.startsWith(import.meta.env.BASE_URL)
        return (
          <li key={l.url}>
            {internal ? (
              <Link className="attachment" to={l.url.slice(import.meta.env.BASE_URL.length - 1)}>
                <Icon name="link" size={18} />
                <span className="attachment-name">{l.title || l.url}</span>
              </Link>
            ) : (
              <a className="attachment" href={l.url} target="_blank" rel="noopener noreferrer">
                <Icon name="link" size={18} />
                <span className="attachment-name">{l.title || l.url}</span>
              </a>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/* ------------------------------------------------------------------ */
/* Composer                                                            */
/* ------------------------------------------------------------------ */

export function PostComposer({ forceKind }: { forceKind?: PostKind }) {
  const { api, cls, isTeacher, reloadFeed, roster, me } = useClass()
  const self = roster.find((r) => r.user_id === me)
  const [open, setOpen] = useState(Boolean(forceKind))
  const [kind, setKind] = useState<PostKind>(forceKind ?? 'aviso')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [topic, setTopic] = useState('')
  const [pinned, setPinned] = useState(false)
  const [links, setLinks] = useState<LinkItem[]>([])
  const [linkUrl, setLinkUrl] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const fileInput = useRef<HTMLInputElement>(null)
  const { busy, error, run, setError } = useAction()

  if (!isTeacher && !cls.students_can_post) {
    return <p className="composer-closed muted">Mural fechado para publicações. Você ainda pode comentar e reagir.</p>
  }

  const reset = () => {
    setTitle('')
    setBody('')
    setTopic('')
    setPinned(false)
    setLinks([])
    setLinkUrl('')
    setFiles([])
    if (!forceKind) setOpen(false)
  }

  const addLink = () => {
    const url = linkUrl.trim()
    if (!/^https?:\/\/\S+\.\S+/.test(url)) {
      setError('Cole um endereço completo, começando com https://')
      return
    }
    setLinks((l) => [...l, { title: '', url }])
    setLinkUrl('')
    setError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const uploaded: Attachment[] = []
    const ok = await run(async () => {
      for (const f of files) {
        if (f.size > 20 * 1024 * 1024) throw new Error(`"${f.name}" passa de 20 MB.`)
      }
      try {
        for (const f of files) uploaded.push(await api.uploadFile(cls.id, f))
        await api.createPost(cls.id, {
          kind,
          title: title.trim(),
          body: body.trim(),
          topic_id: topic || null,
          links,
          attachments: uploaded,
          pinned,
        })
      } catch (err) {
        await api.removeFiles(uploaded.map((u) => u.path))
        throw err
      }
    })
    if (ok) {
      reset()
      await reloadFeed()
    }
  }

  if (!open) {
    return (
      <button type="button" className="composer-collapsed" onClick={() => setOpen(true)}>
        {self ? <Avatar name={self.full_name} url={self.avatar_url} /> : <Icon name="megaphone" size={20} />}
        {isTeacher ? 'Escreva um aviso para a turma' : 'Compartilhe algo ou tire uma dúvida'}
      </button>
    )
  }

  const canSend = (kind === 'material' ? title.trim() : body.trim() || title.trim()) && !busy

  return (
    <form className="composer" onSubmit={submit}>
      {isTeacher && !forceKind && (
        <div className="segmented" role="radiogroup" aria-label="Tipo de publicação">
          {(['aviso', 'material'] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>
              {k === 'aviso' ? 'Aviso' : 'Material'}
            </button>
          ))}
        </div>
      )}
      {(kind === 'material' || isTeacher) && (
        <label className="field">
          <span>{kind === 'material' ? 'Título do material' : 'Título (opcional)'}</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required={kind === 'material'} />
        </label>
      )}
      <label className="field">
        <span className={isTeacher ? '' : 'visually-hidden'}>{kind === 'material' ? 'Descrição (opcional)' : 'Mensagem'}</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          maxLength={5000}
          placeholder={isTeacher ? '' : 'Escreva sua mensagem ou dúvida…'}
          autoFocus={!forceKind}
        />
      </label>

      <div className="composer-row">
        <label className="field">
          <span>Tema relacionado</span>
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">Nenhum</option>
            {TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {AREA_BY_ID[t.area].short} · {t.title}
              </option>
            ))}
          </select>
        </label>
        {isTeacher && (
          <label className="switch">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            <span>Fixar no topo do mural</span>
          </label>
        )}
      </div>

      {isTeacher && (
        <div className="composer-attach">
          <div className="link-adder">
            <input
              type="url"
              inputMode="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addLink()
                }
              }}
              placeholder="https://… (vídeo, site, documento)"
              aria-label="Endereço do link"
            />
            <button type="button" className="btn btn-ghost btn-small" onClick={addLink}>
              <Icon name="link" size={16} /> Adicionar link
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => fileInput.current?.click()}>
              <Icon name="upload" size={16} /> Anexar arquivo
            </button>
            <input
              ref={fileInput}
              type="file"
              multiple
              hidden
              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
              onChange={(e) => {
                setFiles((f) => [...f, ...Array.from(e.target.files ?? [])].slice(0, 10))
                e.target.value = ''
              }}
            />
          </div>
          {(links.length > 0 || files.length > 0) && (
            <ul className="chips-list">
              {files.map((f, i) => (
                <li key={`f${i}`} className="chip-static">
                  <Icon name="paperclip" size={14} /> {f.name}
                  <button type="button" aria-label={`Remover ${f.name}`} onClick={() => setFiles(files.filter((_, k) => k !== i))}>
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
              {links.map((l, i) => (
                <li key={`l${i}`} className="chip-static">
                  <Icon name="link" size={14} /> {l.url}
                  <button type="button" aria-label={`Remover ${l.url}`} onClick={() => setLinks(links.filter((_, k) => k !== i))}>
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="field-help">PDF, imagens, Word, PowerPoint ou Excel, até 20 MB cada.</p>
        </div>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={!canSend}>
          <Icon name="send" size={18} /> {busy ? 'Publicando…' : 'Publicar'}
        </button>
        {!forceKind && (
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Publicação                                                          */
/* ------------------------------------------------------------------ */

function Comments({ post, comments }: { post: Post; comments: Comment[] }) {
  const { api, me, isTeacher, reloadFeed } = useClass()
  const [expanded, setExpanded] = useState(false)
  const [text, setText] = useState('')
  const { busy, error, run } = useAction()
  const shown = expanded ? comments : comments.slice(-2)

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => api.addComment(post.id, text.trim()))) {
      setText('')
      setExpanded(true)
      await reloadFeed()
    }
  }

  return (
    <div className="comments">
      {comments.length > 2 && !expanded && (
        <button type="button" className="btn-text" onClick={() => setExpanded(true)}>
          Ver os {comments.length} comentários
        </button>
      )}
      {shown.length > 0 && (
        <ul className="comment-list">
          {shown.map((c) => (
            <li key={c.id} className="comment">
              <Avatar name={c.author.full_name} url={c.author.avatar_url} size={30} />
              <div>
                <p className="comment-head">
                  <strong>{c.author.full_name}</strong> <Time iso={c.created_at} />
                </p>
                <RichBody text={c.body} />
              </div>
              {(c.author.id === me || isTeacher) && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Apagar comentário"
                  onClick={() => run(async () => {
                    await api.deleteComment(c.id)
                    await reloadFeed()
                  })}
                >
                  <Icon name="trash" size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="comment-form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva um comentário…"
          maxLength={2000}
          aria-label={`Comentar em ${post.title || 'publicação'}`}
        />
        <button type="submit" className="icon-btn icon-btn-send" disabled={busy || !text.trim()} aria-label="Enviar comentário">
          <Icon name="send" size={18} />
        </button>
      </form>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}

function Reactions({ post }: { post: Post }) {
  const { api, me, feed, reloadFeed, roster } = useClass()
  const { run } = useAction()
  const mine = feed.reactions.filter((r) => r.post_id === post.id)
  const names = (emoji: string) =>
    mine
      .filter((r) => r.emoji === emoji)
      .map((r) => roster.find((p) => p.user_id === r.user_id)?.full_name.split(' ')[0] ?? 'alguém')
  return (
    <div className="reactions" role="group" aria-label="Reações">
      {REACTIONS.map((emoji) => {
        const count = mine.filter((r) => r.emoji === emoji).length
        const on = mine.some((r) => r.emoji === emoji && r.user_id === me)
        const who = names(emoji)
        return (
          <button
            key={emoji}
            type="button"
            className={`reaction ${on ? 'is-on' : ''} ${count ? '' : 'is-empty'}`}
            aria-pressed={on}
            title={who.length ? `${REACTION_LABEL[emoji]}: ${who.join(', ')}` : REACTION_LABEL[emoji]}
            onClick={() => run(async () => {
              await api.toggleReaction(post.id, emoji, !on)
              await reloadFeed()
            })}
          >
            <span aria-hidden="true">{emoji}</span>
            <span className="visually-hidden">{REACTION_LABEL[emoji]}</span>
            {count > 0 && <span className="mono">{count}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function PostCard({ post }: { post: Post }) {
  const { api, me, isTeacher, roster, feed, reloadFeed } = useClass()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(post.body)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { busy, error, run } = useAction()
  const comments = feed.comments.filter((c) => c.post_id === post.id)
  const authorRole = roster.find((r) => r.user_id === post.author.id)?.role
  const topic = post.topic_id ? TOPIC_BY_ID.get(post.topic_id) : undefined
  const doubts = feed.reactions.filter((r) => r.post_id === post.id && r.emoji === '❓').length
  // post fixado pelo professor só o professor edita (regra do servidor)
  const canEdit = post.author.id === me && (!post.pinned || isTeacher)
  const canDelete = canEdit || isTeacher

  return (
    <article className={`post ${post.pinned ? 'is-pinned' : ''} post-${post.kind}`}>
      <header className="post-head">
        <Avatar name={post.author.full_name} url={post.author.avatar_url} />
        <div className="post-meta">
          <p>
            <strong>{post.author.full_name}</strong>
            {authorRole === 'teacher' && <span className="badge">Professor</span>}
          </p>
          <p className="muted">
            <Time iso={post.created_at} />
            {post.edited_at && ' · editado'}
          </p>
        </div>
        <div className="post-tags">
          {post.pinned && (
            <span className="tag tag-pin">
              <Icon name="pin" size={14} /> Fixado
            </span>
          )}
          {post.kind === 'material' && <span className="tag">Material</span>}
          {isTeacher && doubts > 0 && <span className="tag tag-doubt">❓ {doubts} com dúvida</span>}
        </div>
      </header>

      {post.title && <h3 className="post-title">{post.title}</h3>}
      {editing ? (
        <div className="post-edit">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} maxLength={5000} aria-label="Editar mensagem" />
          <div className="practice-actions">
            <button
              type="button"
              className="btn btn-primary btn-small"
              disabled={busy || (!draft.trim() && !post.title?.trim())}
              onClick={async () => {
                if (await run(() => api.updatePost(post.id, { body: draft.trim() }))) {
                  setEditing(false)
                  await reloadFeed()
                }
              }}
            >
              Salvar
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        post.body && <RichBody text={post.body} />
      )}

      {topic && (
        <Link to={`/conteudos/${topic.id}`} className="topic-chip" data-area={topic.area}>
          {topic.title} <Icon name="arrowRight" size={14} />
        </Link>
      )}
      <PostLinks links={post.links} attachments={post.attachments} />

      <div className="post-actions">
        <Reactions post={post} />
        <div className="post-tools">
          {isTeacher && (
            <button
              type="button"
              className="btn-text"
              onClick={() => run(async () => {
                await api.updatePost(post.id, { pinned: !post.pinned })
                await reloadFeed()
              })}
            >
              <Icon name="pin" size={16} /> {post.pinned ? 'Desafixar' : 'Fixar'}
            </button>
          )}
          {canEdit && !editing && (
            <button type="button" className="btn-text" onClick={() => setEditing(true)}>
              Editar
            </button>
          )}
          {canDelete &&
            (confirmDelete ? (
              <span className="confirm-inline">
                Apagar?
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  onClick={() => run(async () => {
                    await api.deletePost(post.id)
                    await api.removeFiles(post.attachments.map((a) => a.path))
                    await reloadFeed()
                  })}
                >
                  Apagar
                </button>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmDelete(false)}>
                  Não
                </button>
              </span>
            ) : (
              <button type="button" className="btn-text btn-text-danger" onClick={() => setConfirmDelete(true)}>
                <Icon name="trash" size={16} /> Apagar
              </button>
            ))}
        </div>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Comments post={post} comments={comments} />
    </article>
  )
}

function AssignmentNotice({ a }: { a: Assignment }) {
  const { cls } = useClass()
  return (
    <Link to={`/turmas/${cls.id}/atividades/${a.id}`} className="post post-assignment">
      <span className="assignment-icon" aria-hidden="true">
        <Icon name="clipboard" size={22} />
      </span>
      <span>
        <span className="muted">Nova atividade · <Time iso={a.created_at} /></span>
        <span className="post-assignment-title">{a.title}</span>
        <span className="muted">Entrega: {formatDue(a.due_at)}</span>
      </span>
      <Icon name="arrowRight" />
    </Link>
  )
}

/* ------------------------------------------------------------------ */
/* Mural                                                               */
/* ------------------------------------------------------------------ */

export function FeedTab() {
  const { cls, feed, assignments, submissions, me, isTeacher } = useClass()
  const items = useMemo(() => {
    const posts = feed.posts.map((p) => ({ at: p.created_at, pinned: p.pinned, post: p as Post | null, a: null as Assignment | null }))
    const notices = assignments.map((a) => ({ at: a.created_at, pinned: false, post: null, a }))
    return [...posts, ...notices].sort((x, y) => Number(y.pinned) - Number(x.pinned) || y.at.localeCompare(x.at))
  }, [feed.posts, assignments])

  const upcoming = assignments
    .filter((a) => !isTeacher && statusOf(a, submissions.find((s) => s.assignment_id === a.id && s.student_id === me)) !== 'entregue')
    .filter((a) => !submissions.some((s) => s.assignment_id === a.id && s.student_id === me))
    .sort((a, b) => (a.due_at ?? '9').localeCompare(b.due_at ?? '9'))
    .slice(0, 4)

  return (
    <div className="feed-layout">
      <aside className="feed-side">
        <div className="side-card">
          <p className="mono side-label">{isTeacher ? 'Atividades recentes' : 'Próximas entregas'}</p>
          {(isTeacher ? assignments.slice(0, 4) : upcoming).length === 0 ? (
            <p className="side-note">{isTeacher ? 'Nenhuma atividade criada ainda.' : 'Nada pendente.'}</p>
          ) : (
            <ul className="due-list">
              {(isTeacher ? assignments.slice(0, 4) : upcoming).map((a) => (
                <li key={a.id}>
                  <Link to={`/turmas/${cls.id}/atividades/${a.id}`}>{a.title}</Link>
                  <span className="muted">{formatDue(a.due_at)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="?aba=atividades" className="btn-text">
            Ver todas <Icon name="arrowRight" size={14} />
          </Link>
        </div>
      </aside>
      <div className="feed-main">
        <PostComposer />
        {items.length === 0 && (
          <div className="empty">
            <p className="empty-title">O mural está vazio.</p>
            <div className="empty-body">
              <p>{isTeacher ? 'Publique um aviso de boas-vindas e compartilhe o código da turma.' : 'Quando o professor publicar algo, aparece aqui.'}</p>
            </div>
          </div>
        )}
        {items.map((it) => (it.post ? <PostCard key={it.post.id} post={it.post} /> : <AssignmentNotice key={it.a!.id} a={it.a!} />))}
      </div>
    </div>
  )
}
