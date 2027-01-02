import { useCallback, useSyncExternalStore } from 'react'
import { loadLS, saveLS } from '../utils/localStorage'

const STORAGE_KEY = 'language_v1'

export const LANGUAGES = ['en', 'vi', 'de'] as const
export type Language = typeof LANGUAGES[number]

/** Giá trị lưu trong localStorage có thể cũ hoặc hỏng: chỉ nhận ngôn ngữ đang hỗ trợ. */
function isLanguage(v: unknown): v is Language {
  return typeof v === 'string' && (LANGUAGES as readonly string[]).includes(v)
}

/** Store ngoài React (giống useWatchlist/useTheme), mọi component gọi
 *  useLanguage() dùng chung một nguồn, đổi ở đâu cũng phản ánh khắp app. */
const storedLanguage = loadLS<unknown>(STORAGE_KEY, 'en')
let language: Language = isLanguage(storedLanguage) ? storedLanguage : 'en'
if (typeof document !== 'undefined') document.documentElement.lang = language
const listeners = new Set<() => void>()

function setStoredLanguage(next: Language) {
  language = next
  saveLS(STORAGE_KEY, next)
  if (typeof document !== 'undefined') document.documentElement.lang = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): Language {
  return language
}

/**
 * Ngôn ngữ hiện tại, đọc ngoài React.
 *
 * Dành cho mấy hàm format thuần (vndFormat) bị gọi từ hàng chục chỗ: truyền
 * lang xuống từng call site thì phải sửa gần 50 file mà chẳng thêm thông tin
 * gì. Component nào hiển thị số tiền thì hầu hết đã gọi useT()/useLanguage()
 * nên vẫn render lại khi đổi ngôn ngữ.
 */
export function getLanguage(): Language {
  return language
}

export interface UseLanguageResult {
  language: Language
  setLanguage: (lang: Language) => void
  toggle: () => void
}

export function useLanguage(): UseLanguageResult {
  const current = useSyncExternalStore(subscribe, getSnapshot)
  const setLanguage = useCallback((lang: Language) => setStoredLanguage(lang), [])
  const toggle = useCallback(() => {
    const next = LANGUAGES[(LANGUAGES.indexOf(language) + 1) % LANGUAGES.length]!
    setStoredLanguage(next)
  }, [])
  return { language: current, setLanguage, toggle }
}
