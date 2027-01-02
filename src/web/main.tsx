import { useEffect, useState, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  BookOpen,
  ArrowUp,
  MessageCircle,
  Search,
  FileText,
  PenLine,
  Plus,
  PanelLeft,
  Smartphone,
  KeyRound,
  RefreshCcw,
  LibraryBig,
  X,
  Check,
  ChevronRight,
  Download,
  Trash2,
  FolderOpen,
  Square,
  Clock3,
  Paperclip,
  Image as Picture,
  Monitor,
  Link2,
  Copy,
  Lightbulb,
  CalendarDays,
  Menu,
  Quote,
  ShieldCheck,
} from 'lucide-react'
import type { State, Pair, RecordInfo } from '../types.ts'
import { Landscape } from './Landscape'
import './style.css'

const hosted = location.pathname === '/memory/'
const workspaceTitle = hosted ? '云端工作区' : '本地工作区'
const fileUrl = (name: string) => './api/file/' + encodeURIComponent(name)
const isImage = (name: string) => /\.(png|webp|gif|jpe?g)$/i.test(name)
const title = (name: string) => name.replace(/\.md$/i, '')
const date = (time: number) =>
  new Date(time).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
const pairKey = location.hash.slice(1)
if (pairKey) history.replaceState(null, '', location.pathname)
const accept = '.txt,.md,.markdown,.csv,.json,.pdf,.png,.jpg,.jpeg,.gif,.webp,.log'
const greeting = () => {
  const h = new Date().getHours()
  return h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好'
}
async function post(path: string, body: BodyInit = '', signal?: AbortSignal) {
  const res = await fetch('./api/' + path, { method: 'POST', headers: { 'x-home': '1' }, body, signal })
  const data = await res.json()
  if (!res.ok) throw Error(data.error || '请求失败')
  return data
}

function Modal({ label, children, close }: { label: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={label}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section className="modal">
        <header>
          <b>{label}</b>
          <button aria-label="关闭" className="icon" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  )
}

function PasskeyButton({ register = false, done }: { register?: boolean; done: () => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  if (!browserSupportsWebAuthn()) return null
  async function verify() {
    setPending(true)
    setError('')
    const path = register ? 'passkey/register/' : 'passkey/login/'
    try {
      const optionsJSON = await post(path + 'options')
      const result = register
        ? await startRegistration({ optionsJSON })
        : await startAuthentication({ optionsJSON })
      await post(path + 'verify', JSON.stringify(result))
      done()
    } catch {
      setError(register ? '未能创建通行密钥，请重试。' : '未能验证通行密钥，也可以使用配对码连接。')
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      <button className="secondary passkey" type="button" disabled={pending} onClick={verify}>
        <KeyRound />
        {pending ? '等待确认…' : register ? '创建通行密钥' : '使用通行密钥登录'}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}

function PairPhone({
  close,
  hasPasskey,
  refresh,
}: {
  close: () => void
  hasPasskey?: boolean
  refresh: () => void
}) {
  const [pair, setPair] = useState<Pair>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const load = () => {
    setError('')
    setPair(undefined)
    setLoading(true)
    post('pair')
      .then(setPair)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }
  useEffect(() => {
    if (!hosted) load()
  }, [])
  useEffect(() => {
    if (!pair) return
    const timer = setTimeout(
      () => {
        setPair(undefined)
        setError('配对码已过期，请重新生成。')
      },
      Math.max(0, pair.expires - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [pair])
  return (
    <Modal label={hosted ? '连接设备' : '连接手机'} close={close}>
      <p>
        {hosted
          ? '用新设备扫码，或在登录页输入六位配对码。5 分钟内有效，限用一次。请只连接自己的设备。'
          : '在同一可信 Wi-Fi 下扫码。首次配对后，用同一浏览器打开下方地址即可。二维码和配对码 5 分钟内有效，限用一次。'}
      </p>
      {pair ? (
        <>
          <img className="qr" alt="配对二维码" src={pair.qr} />
          <div className="pairinfo">
            {hosted ? '在新设备上打开' : '也可以在手机浏览器输入'}
            <br />
            <strong>{pair.url}</strong>
            <br />
            配对码 <b>{pair.pin}</b>
          </div>
        </>
      ) : (
        error && <p role="alert">{error}</p>
      )}
      {!hosted && (
        <p className="hint">
          请核对自签名证书对应的地址。配对后可查看个人记忆、使用 Codex。浏览器会记住配对，连续 180
          天未使用或断开所有手机后需重新配对。
        </p>
      )}
      <div className="actions">
        {!hosted && (
          <button
            className="danger"
            onClick={() =>
              post('unpair')
                .then(close)
                .catch((e) => setError(e.message))
            }
          >
            断开所有手机
          </button>
        )}
        <button className={hosted ? 'primary generate' : 'primary'} disabled={loading} onClick={load}>
          {loading ? '生成中…' : pair ? '重新生成' : '生成配对码'}
        </button>
      </div>
      {hosted && (
        <div className="passkey-area">
          {hasPasskey ? (
            <p>
              <Check /> 通行密钥已设置，可在已同步密钥的设备上直接登录。
            </p>
          ) : (
            <>
              <p>身边没有其他设备时，可用通行密钥登录。建议将它保存在可跨设备同步的密码管理器中。</p>
              <PasskeyButton register done={refresh} />
            </>
          )}
        </div>
      )}
    </Modal>
  )
}

function Note({ save, close }: { save: (file: File) => Promise<void>; close: () => void }) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit() {
    if (busy || !value.trim()) return
    setBusy(true)
    const name =
      value
        .trim()
        .split('\n')[0]
        .replace(/^#+\s*/, '')
        .slice(0, 28) || '随手记'
    try {
      await save(new File([value.trim() + '\n'], name + '.md'))
      close()
    } catch (e) {
      setBusy(false)
      setError((e as Error).message)
    }
  }
  return (
    <Modal close={close} label="随手记">
      <textarea
        autoFocus
        className="note"
        placeholder="记下一句话、一个想法，或粘贴一段文字…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submit()
        }}
      />
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <small>保存在本机，供助手按需查阅</small>
        <button className="primary" disabled={busy || !value.trim()} onClick={submit}>
          保存记忆
        </button>
      </div>
    </Modal>
  )
}

function Reader({ name, close, quote }: { name: string; close: () => void; quote: () => void }) {
  const [text, setText] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const url = fileUrl(name)
  const binary = isImage(name) || /\.pdf$/i.test(name)
  useEffect(() => {
    if (!binary)
      fetch(url)
        .then((r) => (r.ok ? r.text() : Promise.reject(Error('记录已失效'))))
        .then(setText)
        .catch((e) => setError(e.message))
  }, [url])
  return (
    <Modal close={close} label="查看记忆">
      <h3>{name}</h3>
      {isImage(name) ? (
        <img className="photo" src={url} alt={name} />
      ) : binary ? (
        <p>下载 PDF 查看原文。</p>
      ) : (
        <div className="text">{text}</div>
      )}
      {error && <p>{error}</p>}
      {confirm ? (
        <>
          <p>删除此文件？已有会话中引用过的内容会保留。</p>
          <div className="actions">
            <button onClick={() => setConfirm(false)}>取消</button>
            <button
              className="danger"
              onClick={() =>
                post('delete/' + encodeURIComponent(name))
                  .then(close)
                  .catch((e) => setError(e.message))
              }
            >
              确认删除
            </button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button className="icon danger" aria-label="删除记忆" onClick={() => setConfirm(true)}>
            <Trash2 />
          </button>
          <a download={name} href={url}>
            <Download />
            下载
          </a>
          <button className="primary" onClick={quote}>
            <Quote />
            在对话中引用
          </button>
        </div>
      )}
    </Modal>
  )
}

function Library({
  records,
  read,
  note,
  upload,
}: {
  records: RecordInfo[]
  read: (s: string) => void
  note: () => void
  upload: () => void
}) {
  const [q, search] = useState('')
  const [results, setResults] = useState(records)
  useEffect(() => {
    if (!q) {
      setResults(records)
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      post('search', q, controller.signal)
        .then((data) => {
          if (Array.isArray(data)) setResults(data)
        })
        .catch(() => {})
    }, 140)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q, records])
  return (
    <div className="scroll">
      <div className="library">
        <h1>个人记忆</h1>
        <p>保存在{hosted ? '服务器' : '这台 Mac'}上的笔记和文件，Codex 可以在对话中查阅。</p>
        <div className="tools">
          <label>
            <Search />
            <input value={q} placeholder="搜索标题和正文" onChange={(e) => search(e.target.value)} />
          </label>
          <button className="secondary" onClick={upload}>
            <Paperclip />
            上传
          </button>
          <button className="primary" onClick={note}>
            <PenLine />
            随手记
          </button>
        </div>
        {!results.length ? (
          <div className="blank">
            <FolderOpen size={36} />
            <h3>{q ? '没有找到匹配的记忆' : '还没有记忆'}</h3>
            {!q && '写下一个想法，或者上传一份资料。'}
          </div>
        ) : (
          results.map((entry) => (
            <button className="row" key={entry.name} onClick={() => read(entry.name)}>
              {isImage(entry.name) ? <Picture /> : <FileText />}
              <span>
                <b>{title(entry.name)}</b>
                <small>{entry.preview || Math.ceil(entry.size / 1024) + ' KB'}</small>
              </span>
              <time>{date(entry.time)}</time>
              <ChevronRight />
            </button>
          ))
        )}
      </div>
    </div>
  )
}

function App() {
  const [state, setState] = useState<State>()
  const [offline, setOffline] = useState(false)
  const [needsPair, setNeedsPair] = useState(false)
  const [pin, setPin] = useState('')
  const [library, setLibrary] = useState(false)
  const [panel, setPanel] = useState(innerWidth > 760)
  const [modal, setModal] = useState<'phone' | 'note' | 'info' | null>(null)
  const [file, setFile] = useState('')
  const [files, setFiles] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, notify] = useState('')
  const [copied, setCopied] = useState(0)
  const view = useRef<HTMLDivElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const stick = useRef(true)
  const sequence = useRef(0)
  const showError = (e: unknown) => notify((e as Error).message || '连接失败')
  async function refresh(initialKey?: string) {
    const n = ++sequence.current
    try {
      const r = await fetch('./api/state')
      if (r.status === 401) {
        if (initialKey) return void link(initialKey)
        setState(undefined)
        setNeedsPair(true)
        return
      }
      if (!r.ok) throw Error()
      const data = await r.json()
      if (n !== sequence.current) return
      setState(data)
      setOffline(false)
      setNeedsPair(false)
    } catch {
      setOffline(true)
    }
  }
  const link = async (code: string) => {
    try {
      await post('link', code)
      notify('')
      await refresh()
    } catch (e) {
      showError(e)
      setNeedsPair(true)
    }
  }
  useEffect(() => {
    // A saved QR-code URL may still carry a used token. Prefer an existing pairing.
    void refresh(pairKey)
  }, [])
  useEffect(() => {
    if (!state) return
    const events = new EventSource('./api/events')
    events.onmessage = () => void refresh()
    events.addEventListener('partial', (event) => {
      const { live, step } = JSON.parse(event.data)
      setState((old) => (old && old.live !== null ? { ...old, live, step } : old))
    })
    events.addEventListener('revoked', () => {
      events.close()
      sequence.current++
      setState(undefined)
      setNeedsPair(true)
      setPin('')
      setFiles([])
      setInput('')
      setFile('')
      setModal(null)
    })
    events.onerror = () => {
      void refresh()
    }
    const focus = () => {
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', focus)
    return () => {
      events.close()
      document.removeEventListener('visibilitychange', focus)
    }
  }, [!!state])
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => notify(''), 4500)
      return () => clearTimeout(t)
    }
  }, [notice])
  useEffect(() => {
    const el = view.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [state, library])
  useEffect(() => {
    const el = editor.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
    }
  }, [input, library])
  function navigate(toLibrary = false) {
    if (innerWidth <= 760) setPanel(false)
    stick.current = true
    setLibrary(toLibrary)
  }
  const select = (name: string) => {
    if (!files.includes(name)) setFiles((old) => [...old, name].slice(0, 5))
    setFile('')
    navigate()
    setTimeout(() => editor.current?.focus(), 50)
  }
  const store = async (f: File) => {
    if (f.size > 8388608) throw Error('单个文件请控制在 8 MB 以内')
    const { name } = await post('upload/' + encodeURIComponent(f.name), f)
    await refresh()
    return name as string
  }
  async function upload(f: File) {
    setBusy(true)
    try {
      const name = await store(f)
      if (!library) select(name)
      notify('已保存到个人记忆')
    } catch (e) {
      showError(e)
    } finally {
      setBusy(false)
    }
  }
  const submit = async () => {
    if (
      !state ||
      (!input.trim() && !files.length) ||
      busy ||
      state.live !== null ||
      state.status !== 'ready' ||
      offline
    )
      return
    setBusy(true)
    stick.current = true
    try {
      await post('send', JSON.stringify({ body: input, files, after: state.messages.at(-1)?.id || 0 }))
      setInput('')
      setFiles([])
      await refresh()
    } catch (e) {
      showError(e)
      void refresh()
    } finally {
      setBusy(false)
    }
  }
  if (!state)
    return (
      <div className="gate">
        <img src="./icon.svg" width="50" />
        <h2>{needsPair ? '连接到 Home' : offline ? 'Home 暂时离线' : '正在打开 Home…'}</h2>
        {needsPair ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void link(pin)
            }}
          >
            {hosted && <PasskeyButton done={() => void refresh()} />}
            <p>{hosted ? '或在已登录设备上点「连接设备」' : '输入 Mac「连接手机」里显示的六位配对码'}</p>
            <input
              aria-label="配对码"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="六位配对码"
              value={pin}
              maxLength={6}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
            <button className="primary" disabled={pin.length !== 6}>
              连接
            </button>
          </form>
        ) : offline ? (
          <button onClick={() => void refresh()}>重新连接</button>
        ) : null}
        <p role="alert">{notice}</p>
      </div>
    )
  const { entries, messages, live, local, status } = state
  const empty = messages.length === 0 && live === null
  function open(name: string) {
    if (innerWidth <= 760) setPanel(false)
    setFile(name)
  }
  function prompt(value: string) {
    setInput(value)
    editor.current?.focus()
  }
  const links = (href: string, children: ReactNode) => {
    let name = ''
    try {
      name = decodeURIComponent(href.split('#')[0].split('/').at(-1) || '')
    } catch {}
    if (!/^https?:/i.test(href) && entries.some((e) => e.name === name))
      return (
        <button className="reference" onClick={() => open(name)}>
          {children}
        </button>
      )
    return /^https?:\/\//i.test(href) ? (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <>{children}</>
    )
  }
  const markdown = (body: string) => (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ href, children }) => links(href || '', children),
        img: ({ alt }) => <>{alt}</>,
        table: ({ children }) => (
          <div className="table-scroll" role="region" aria-label="回答表格" tabIndex={0}>
            <table>{children}</table>
          </div>
        ),
      }}
    >
      {body}
    </Markdown>
  )
  return (
    <div className={'shell ' + (panel ? 'expanded' : '')}>
      {panel && <button className="shade" aria-label="收起导航" onClick={() => setPanel(false)} />}
      <aside>
        <div className="brand">
          <img src="./icon.svg" />
          Home
          <button aria-label="收起侧栏" className="icon" onClick={() => setPanel(false)}>
            <PanelLeft />
          </button>
        </div>
        <nav>
          <button className={!library ? 'active' : ''} onClick={() => navigate()}>
            <MessageCircle />
            主会话
          </button>
          <button className={library ? 'active' : ''} onClick={() => navigate(true)}>
            <LibraryBig />
            个人记忆<span className="count">{entries.length}</span>
          </button>
          <button
            onClick={() => {
              if (innerWidth <= 760) setPanel(false)
              setModal('note')
            }}
          >
            <PenLine />
            随手记
          </button>
        </nav>
        <div className="recent">
          <div className="caption">
            最近记忆
            <button className="icon" title="添加记录" onClick={() => setModal('note')}>
              <Plus />
            </button>
          </div>
          {entries.length ? (
            entries.slice(0, 12).map((e) => (
              <button key={e.name} onClick={() => open(e.name)}>
                {isImage(e.name) ? <Picture /> : <FileText />}
                <span>{title(e.name)}</span>
              </button>
            ))
          ) : (
            <p>随手记下的想法和上传的资料会出现在这里。</p>
          )}
        </div>
        <button className="machine" onClick={() => setModal('info')}>
          <span>
            <Monitor />
          </span>
          <div>
            <b>{workspaceTitle}</b>
            <small>
              <i className={offline ? 'off' : ''} />
              {hosted ? (offline ? '服务器离线' : '服务器在线') : offline ? 'Mac 离线' : 'Mac 在线'}
            </small>
          </div>
          <ChevronRight />
        </button>
      </aside>
      <main>
        <header className="top">
          <button className="icon toggle" aria-label="打开导航" onClick={() => setPanel(true)}>
            <Menu />
          </button>
          <b>{library ? '个人记忆' : '主会话'}</b>
          <div className={'status ' + (status === 'ready' && !offline ? '' : 'down')}>
            <i />
            {offline
              ? '已断开'
              : status === 'ready'
                ? 'Codex 已连接'
                : status === 'starting'
                  ? '正在连接 Codex'
                  : 'Codex 离线'}
          </div>
          {(local || hosted) && (
            <button className="connect" onClick={() => setModal('phone')}>
              <Smartphone />
              {hosted ? '连接设备' : '连接手机'}
            </button>
          )}
        </header>
        {offline || status === 'offline' ? (
          <div className="warning">
            {offline ? '无法连接到 Home，请检查网络和服务状态' : state.error}
            <button onClick={() => (offline ? refresh() : post('retry').catch(showError))}>
              <RefreshCcw />
              重连
            </button>
          </div>
        ) : null}
        {library ? (
          <Library
            records={entries}
            read={open}
            note={() => setModal('note')}
            upload={() => picker.current?.click()}
          />
        ) : (
          <>
            <div className={'chat ' + (empty ? 'empty' : '')}>
              {empty ? (
                <div className="intro">
                  <Landscape />
                  <h1>{greeting()}，想聊点什么？</h1>
                </div>
              ) : (
                <div
                  ref={view}
                  className="scroll"
                  onScroll={(e) => {
                    const el = e.currentTarget
                    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90
                  }}
                >
                  <div className="messages">
                    {messages.map((m) => (
                      <article className={m.role} key={m.id}>
                        {m.role === 'assistant' && (
                          <strong>
                            <img src="./icon.svg" />
                            Codex
                          </strong>
                        )}
                        {m.files.map((f) => (
                          <button key={f} className="chip" onClick={() => open(f)}>
                            <FileText />
                            {title(f)}
                          </button>
                        ))}
                        <div className="body">{m.role === 'assistant' ? markdown(m.body) : m.body}</div>
                        <time>
                          {date(m.time)}
                          {m.role === 'assistant' && (
                            <button
                              aria-label="复制回复"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(m.body)
                                  setCopied(m.id)
                                  setTimeout(() => setCopied(0), 1600)
                                } catch {
                                  notify('请长按文字进行复制')
                                }
                              }}
                            >
                              {copied === m.id ? <Check /> : <Copy />}
                            </button>
                          )}
                        </time>
                      </article>
                    ))}
                    {live !== null && (
                      <article className="assistant">
                        <strong>
                          <img src="./icon.svg" />
                          Codex
                        </strong>
                        <div className="body">
                          {live ? markdown(live) : <span className="thinking">{state.step}…</span>}
                        </div>
                      </article>
                    )}
                  </div>
                </div>
              )}
              <div className="compose-area">
                <section className="composer">
                  {!!files.length && (
                    <div className="chips">
                      {files.map((f) => (
                        <button
                          className="chip"
                          key={f}
                          onClick={() => setFiles(files.filter((x) => x !== f))}
                        >
                          <FileText />
                          {title(f)}
                          <X />
                        </button>
                      ))}
                    </div>
                  )}
                  <textarea
                    ref={editor}
                    value={input}
                    rows={1}
                    placeholder="给 Codex 发消息…"
                    aria-label="给 Codex 发消息"
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing &&
                        matchMedia('(pointer:fine)').matches
                      ) {
                        e.preventDefault()
                        void submit()
                      }
                    }}
                  />
                  <footer>
                    <button
                      className="icon"
                      title="上传并保存到个人记忆"
                      aria-label="上传文件"
                      disabled={busy || files.length >= 5}
                      onClick={() => picker.current?.click()}
                    >
                      <Paperclip />
                    </button>
                    <button
                      title="打开个人记忆，选择记录进行引用"
                      className="memory-btn"
                      onClick={() => navigate(true)}
                    >
                      <BookOpen />
                      个人记忆
                    </button>
                    {live !== null ? (
                      <button
                        className="send"
                        aria-label="停止回复"
                        onClick={() => post('stop').catch(showError)}
                      >
                        <Square size={15} fill="currentColor" />
                      </button>
                    ) : (
                      <button
                        className="send"
                        aria-label="发送"
                        disabled={offline || status !== 'ready' || busy || (!input.trim() && !files.length)}
                        onClick={submit}
                      >
                        <ArrowUp size={21} />
                      </button>
                    )}
                  </footer>
                </section>
                {empty && (
                  <div className="prompts">
                    <button onClick={() => prompt('帮我回顾最近的记录，看看有哪些值得继续的想法。')}>
                      <Clock3 />
                      回顾最近记忆
                    </button>
                    <button onClick={() => prompt('我想梳理一个想法，帮我理清思路。\n')}>
                      <Lightbulb />
                      梳理想法
                    </button>
                    <button onClick={() => prompt('根据我最近的安排，帮我制定今天的计划。')}>
                      <CalendarDays />
                      规划今天
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="privacy">
              <ShieldCheck />
              对话保存在本机，相关内容由 Codex 处理
            </div>
          </>
        )}
      </main>
      <input
        hidden
        type="file"
        ref={picker}
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void upload(f)
          e.target.value = ''
        }}
      />
      {modal === 'phone' && (
        <PairPhone
          close={() => setModal(null)}
          hasPasskey={state.hasPasskey}
          refresh={() => void refresh()}
        />
      )}
      {modal === 'note' && (
        <Note
          close={() => setModal(null)}
          save={async (f) => {
            await store(f)
            notify('已保存到个人记忆')
          }}
        />
      )}
      {modal === 'info' && (
        <Modal label={workspaceTitle} close={() => setModal(null)}>
          <p>
            {hosted
              ? '已配对设备共用服务器上的 Codex 主会话。无需保持 Mac 在线。'
              : 'Mac 和已配对的手机共用一段 Codex 主会话。只有 Mac 唤醒且服务运行时才能访问。'}
          </p>
          <p>
            个人资料保存在 home/memory，交流按天归档到 home/conversations。删除原件不会清除历史对话中的内容。
          </p>
          <p>助手以只读方式查阅资料。提问和相关材料会发给 Codex 处理。请仅配对本人的设备。</p>
          {(local || hosted) && (
            <button className="primary" onClick={() => setModal('phone')}>
              <Link2 />
              {hosted ? '管理设备连接' : '管理手机连接'}
            </button>
          )}
        </Modal>
      )}
      {file && <Reader name={file} close={() => setFile('')} quote={() => select(file)} />}
      {!!notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
