import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export async function post(path: string, body: BodyInit = '', signal?: AbortSignal) {
  const res = await fetch('./api/' + path, { method: 'POST', headers: { 'x-home': '1' }, body, signal })
  const data = await res.json()
  if (!res.ok) throw Error(data.error || '请求失败')
  return data
}

export function Modal({
  label,
  children,
  close,
  locked,
}: {
  label: string
  children: ReactNode
  close: () => void
  locked?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0
  }, [label])
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      aria-label={label}
      onClick={(e) => {
        if (!locked && e.target === ref.current) close()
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
