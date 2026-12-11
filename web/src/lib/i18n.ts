import { createI18n } from 'vue-i18n'
import en from '../locales/en.ts'
import vi from '../locales/vi.ts'

export type AuthError = keyof typeof vi.authError

const localeKey = 'nihongo-language-admin'

export function readAdminLocale(storage?: Pick<Storage, 'getItem'>) {
  try {
    return (storage ?? window.localStorage).getItem(localeKey) === 'en' ? 'en' : 'vi'
  } catch {
    return 'vi'
  }
}

export function saveAdminLocale(locale: string, storage?: Pick<Storage, 'setItem'>) {
  if (locale !== 'vi' && locale !== 'en') return
  try {
    const target = storage ?? window.localStorage
    target.setItem(localeKey, locale)
  } catch {
    // The selected locale still applies to the current page.
  }
}

export const i18n = createI18n({
  legacy: false,
  locale: readAdminLocale(),
  fallbackLocale: 'vi',
  messages: { vi, en },
})
