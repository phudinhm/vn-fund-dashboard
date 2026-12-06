import { useCallback, useSyncExternalStore } from 'react'
import { loadLS, saveLS } from '../utils/localStorage'

const STORAGE_KEY = 'collapsed_v1'

/**
 * Trạng thái thu gọn của các khối (nhóm tab, section trong tab), lưu chung một
 * khoá localStorage. Store ngoài React giống useTheme/useLanguage: mọi chỗ dùng
 * chung một nguồn và nhớ lựa chọn của người dùng giữa các lần vào.
 *
 * Lưu theo id của khối. true = đang thu gọn. Khối chưa từng chạm vào dùng giá
 * trị mặc định do nơi gọi truyền vào.
 */
let state: Record<string, boolean> = (() => {
  const raw = loadLS<unknown>(STORAGE_KEY, {})
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, boolean>) : {}
})()
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): Record<string, boolean> {
  return state
}

function setCollapsed(id: string, value: boolean) {
  state = { ...state, [id]: value }
  saveLS(STORAGE_KEY, state)
  for (const listener of listeners) listener()
}

/** Mở một khối từ bên ngoài (vd bấm mục lục nhảy tới section đang đóng). */
export function expandCollapsed(id: string) {
  if (state[id]) setCollapsed(id, false)
}

export function useCollapsed(id: string, defaultCollapsed = false): [boolean, (value?: boolean) => void] {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot)
  const collapsed = snapshot[id] ?? defaultCollapsed
  const toggle = useCallback(
    (value?: boolean) => setCollapsed(id, value ?? !(state[id] ?? defaultCollapsed)),
    [id, defaultCollapsed],
  )
  return [collapsed, toggle]
}
