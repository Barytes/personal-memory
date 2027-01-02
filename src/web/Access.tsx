import { useEffect, useState } from 'react'
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { Check, Copy, KeyRound, Monitor, Smartphone, ShieldCheck } from 'lucide-react'
import type { Pair, State } from '../types.ts'
import { Modal, post } from './shared'

export const hosted = location.pathname === '/memory/'

function PairForm({ close }: { close: () => void }) {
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
    <>
      <p>
        {hosted
          ? '用新设备扫码或输入六位配对码。仅限本人使用，5 分钟内有效，限用一次。'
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
    </>
  )
}

type Purpose = 'register' | 'login' | 'recovery'
const labels = {
  register: '创建通行密钥',
  login: '使用通行密钥登录',
  recovery: '验证并生成恢复码',
}

async function verify(purpose: Purpose) {
  const path = 'passkey/' + purpose + '/'
  const optionsJSON = await post(path + 'options')
  const result =
    purpose === 'register'
      ? await startRegistration({ optionsJSON })
      : await startAuthentication({ optionsJSON })
  return post(path + 'verify', JSON.stringify(result))
}

export function Login({
  canLogin,
  link,
  refresh,
}: {
  canLogin: boolean
  link: (code: string, recovery: boolean) => Promise<void>
  refresh: () => void
}) {
  const available = canLogin && browserSupportsWebAuthn()
  const [method, change] = useState<'login' | 'pair' | 'recover'>(available ? 'login' : 'pair')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const login = method === 'login' && available
  const recover = method === 'recover'
  const switchTo = (next: typeof method) => {
    setCode('')
    setError('')
    change(next)
  }
  const valid = recover ? code.replace(/[\s-]/g, '').length === 24 : code.length === 6
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy || (!login && !valid)) return
        setBusy(true)
        setError('')
        try {
          if (login) {
            await verify('login')
            refresh()
          } else {
            await link(code, recover)
          }
        } catch {
          setError('未能验证通行密钥。请重试，或改用配对码或恢复码。')
          refresh()
        } finally {
          setBusy(false)
        }
      }}
    >
      {login ? (
        <>
          <p>用面容、指纹或设备密码确认登录。</p>
          <button className="primary" disabled={busy}>
            <KeyRound />
            {busy ? '等待确认…' : labels.login}
          </button>
          <details className="access-help">
            <summary>系统提示没有通行密钥或要求扫码？</summary>
            <p>
              系统的二维码需要用已保存此密钥的手机扫描。若只在另一台设备上登录过
              Home，可取消扫码，选择「使用配对码」。
            </p>
            <p>使用 Apple「密码」时，请确认两台设备登录同一 Apple 账户，并在 iCloud 的「密码」中开启同步。</p>
          </details>
        </>
      ) : recover ? (
        <>
          <p>输入你事先保存的一条恢复码。登录成功后，这条码会失效。</p>
          <input
            aria-label="恢复码"
            className="recovery-input"
            placeholder="粘贴或输入恢复码"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            value={code}
            maxLength={64}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="primary" disabled={busy || !valid}>
            恢复登录
          </button>
          <p className="hint">
            没有保存恢复码？可在其他已登录的浏览器生成配对码，也可通过 SSH 在服务器上获取配对码。
          </p>
        </>
      ) : (
        <>
          <p>
            {hosted
              ? '在已登录的浏览器中点「连接设备」，再点「生成配对码」。'
              : '输入 Mac「连接手机」里显示的六位配对码'}
          </p>
          <input
            aria-label="配对码"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="六位配对码"
            value={code}
            maxLength={6}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button className="primary" disabled={busy || !valid}>
            连接
          </button>
          {hosted && (
            <details className="access-help">
              <summary>找不到已登录的设备？</summary>
              <p>
                能直接打开主会话的浏览器就可以生成配对码。首次连接或所有设备都已退出时，可通过 SSH
                在服务器运行配对工具获取六位码。
              </p>
            </details>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {hosted && canLogin && (
        <div className="login-options">
          {available && !login && (
            <button type="button" disabled={busy} onClick={() => switchTo('login')}>
              {labels.login}
            </button>
          )}
          {(login || recover) && (
            <button type="button" disabled={busy} onClick={() => switchTo('pair')}>
              使用配对码
            </button>
          )}
          {!recover && (
            <button type="button" disabled={busy} onClick={() => switchTo('recover')}>
              使用恢复码
            </button>
          )}
        </div>
      )}
    </form>
  )
}

const timestamp = (n: number) =>
  new Date(n).toLocaleString('zh-CN', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

function DeviceList({
  devices,
  refresh,
}: {
  devices: NonNullable<State['access']>['devices']
  refresh: () => void
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  return (
    <div className="access-section">
      <b>已连接的浏览器 · {devices.length}</b>
      <p className="hint">名称由浏览器推测。断开只会让该浏览器退出，不会删除通行密钥。</p>
      {devices.map((device) => (
        <div className="login-row" key={device.id}>
          {/iPhone|iPad|Android/.test(device.label) ? <Smartphone /> : <Monitor />}
          <div>
            <b>{device.label}</b>
            <small>{device.lastSeen ? '最近使用 ' + timestamp(device.lastSeen) : '尚未在新版中访问'}</small>
          </div>
          {device.current ? (
            <span>当前浏览器</span>
          ) : (
            <button
              className="danger"
              disabled={pending}
              onClick={async () => {
                if (!confirm('断开「' + device.label + '」的连接？此浏览器需要重新登录。')) return
                setError('')
                setPending(true)
                try {
                  await post('disconnect', device.id)
                } catch {
                  setError('未能断开，请刷新列表后重试。')
                } finally {
                  setPending(false)
                  refresh()
                }
              }}
            >
              断开
            </button>
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

export function Connections({
  setup,
  close,
  hasPasskey,
  access,
  refresh,
}: {
  setup: boolean
  close: () => void
  hasPasskey: boolean
  access: State['access']
  refresh: () => void
}) {
  const [step, setStep] = useState<'setup' | 'devices' | 'recovery' | 'saved'>(setup ? 'setup' : 'devices')
  const [codes, setCodes] = useState<string[]>([])
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!hosted || !access)
    return (
      <Modal label="连接手机" close={close}>
        <PairForm close={close} />
      </Modal>
    )
  const count = access.recoveryRemaining
  const supported = browserSupportsWebAuthn()
  const title =
    step === 'setup'
      ? '下次登录更方便'
      : step === 'saved'
        ? '通行密钥已设置'
        : step === 'devices'
          ? '连接设备'
          : codes.length
            ? '保存你的恢复码'
            : '一次性恢复码'
  function dismiss() {
    if (busy || (codes.length && !confirm('关闭后无法再次查看这组恢复码。确定关闭？'))) return
    close()
  }
  function action(purpose: 'register' | 'recovery') {
    if (!supported) return <p>当前浏览器不支持通行密钥，请使用 Safari 等支持该功能的浏览器。</p>
    return (
      <button
        className="primary generate"
        disabled={busy}
        onClick={async () => {
          setError('')
          setBusy(true)
          try {
            const result = await verify(purpose)
            if (purpose === 'register') setStep('saved')
            else setCodes(result.codes)
          } catch {
            setError(
              purpose === 'register'
                ? '未能创建通行密钥，请重试。'
                : '未能确认新恢复码。请在保存了密钥的设备上重试。',
            )
          } finally {
            setBusy(false)
            refresh()
          }
        }}
      >
        <KeyRound />
        {busy ? '等待确认…' : labels[purpose]}
      </button>
    )
  }
  const backup = (
    <button
      className="secondary access-button"
      disabled={busy}
      onClick={() => {
        setError('')
        setStep('recovery')
      }}
    >
      <ShieldCheck />
      {count ? '重新生成恢复码' : '生成恢复码'}
    </button>
  )
  const enroll = (
    <>
      <p>创建通行密钥后，即使其他设备不在身边，也能用 Face ID、Touch ID 或设备密码登录。</p>
      <p>在 Apple 设备上，建议保存到「密码」，并在 iCloud 中打开密码同步。</p>
      {action('register')}
    </>
  )
  return (
    <Modal label={title} close={dismiss} locked={busy || !!codes.length}>
      {step === 'recovery' ? (
        codes.length ? (
          <>
            <p>仅显示这一次。每条都能单独登录 Home，请离线保管，勿发送给他人。</p>
            <div className="recovery-codes">
              {codes.map((code) => (
                <code key={code}>{code}</code>
              ))}
            </div>
            <div className="actions">
              <button
                className="secondary access-button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(codes.join('\n'))
                    setCopied(true)
                    setError('')
                  } catch {
                    setError('无法复制，请长按选中恢复码并手动保存。')
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? '已复制' : '复制全部'}
              </button>
              <button className="primary" onClick={close}>
                我已保存
              </button>
            </div>
          </>
        ) : (
          <>
            <p>如果通行密钥不可用，且没有其他已登录设备，可在登录页使用其中一条恢复码。每条仅能使用一次。</p>
            <p>请用已保存的通行密钥确认。新生成的 8 条恢复码只显示一次，请保存在 Home 以外的安全位置。</p>
            {count > 0 && <p role="alert">生成后，之前剩余的 {count} 条恢复码将立即失效。</p>}
            {action('recovery')}
            <button
              className="later"
              disabled={busy}
              onClick={() => {
                setError('')
                setStep('devices')
              }}
            >
              返回
            </button>
          </>
        )
      ) : step === 'devices' ? (
        <>
          <PairForm close={close} />
          <div className="access-section">
            {hasPasskey ? (
              <>
                <b>
                  <Check /> 通行密钥已设置
                </b>
                <small>
                  {access.passkeyCreatedAt
                    ? '创建于 ' + timestamp(access.passkeyCreatedAt)
                    : '旧版未记录创建时间'}
                </small>
                <p className="hint">
                  已同步密钥的设备可直接登录。若系统要求扫码，请用保存了密钥的手机扫描，或改用上方配对码。
                </p>
              </>
            ) : (
              <>
                <b>设置通行密钥</b>
                {enroll}
              </>
            )}
          </div>
          {hasPasskey && (
            <div className="access-section">
              <b>一次性恢复码{count > 0 && ' · 剩余 ' + count + ' 条'}</b>
              <p className="hint">
                {count
                  ? '每条可用一次。请与日常登录设备分开保管。'
                  : '没有可用的恢复码。提前保存一组，通行密钥不可用时也能登录。'}
              </p>
              {backup}
            </div>
          )}
          <DeviceList devices={access.devices} refresh={refresh} />
        </>
      ) : (
        <>
          {step === 'saved' || hasPasskey ? (
            <>
              <p>已同步密钥的设备可以直接登录。建议再保存一组一次性恢复码，以防无法使用通行密钥。</p>
              {backup}
            </>
          ) : (
            enroll
          )}
          <button className="later" disabled={busy} onClick={close}>
            稍后设置
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  )
}
