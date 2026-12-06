import { useLanguage, LANGUAGES, type Language } from '../hooks/useLanguage'
import { useT } from '../i18n'

/** Nhãn ngắn trên nút. Tên đầy đủ nằm ở title/aria-label để đọc màn hình hiểu. */
const SHORT: Record<Language, string> = { en: 'EN', vi: 'VI', de: 'DE' }
const FULL: Record<Language, string> = { en: 'English', vi: 'Tiếng Việt', de: 'Deutsch' }

/**
 * Công tắc ngôn ngữ dạng segmented control, thay cho nút đảo qua lại hai trạng
 * thái (không dùng được khi có ba ngôn ngữ trở lên). Thumb trượt theo lựa chọn
 * bằng transform, đồng bộ với pill trượt của thanh tab. Mặc định là tiếng Anh.
 */
export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage()
  const t = useT()
  const index = LANGUAGES.indexOf(language)

  return (
    <div
      className="lang-switch"
      role="group"
      aria-label={t('app.language.label')}
      style={{ '--lang-i': index, '--lang-n': LANGUAGES.length } as React.CSSProperties}
    >
      <span className="lang-switch-thumb" aria-hidden="true" />
      {LANGUAGES.map(code => (
        <button
          key={code}
          type="button"
          lang={code}
          className={`lang-switch-btn${code === language ? ' lang-switch-btn--on' : ''}`}
          aria-pressed={code === language}
          title={FULL[code]}
          aria-label={FULL[code]}
          onClick={() => setLanguage(code)}
        >
          {SHORT[code]}
        </button>
      ))}
    </div>
  )
}
