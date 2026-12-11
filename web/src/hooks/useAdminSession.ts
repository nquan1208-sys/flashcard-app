import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { Session } from '@supabase/supabase-js'
import { onMounted, onUnmounted, ref } from 'vue'
import type { AuthError } from '../lib/i18n.ts'
import { adminSessionKey, supabase } from '../lib/supabase.ts'

export function useAdminSession() {
  const page = ref<'loading' | 'login' | 'retry' | 'admin'>('loading')
  const email = ref('')
  const messageKeys = ref<AuthError[]>([])
  const busy = ref(false)
  let session: Session | null = null
  let revision = 0

  function closeAdmin() {
    revision++
    session = null
    email.value = ''
    page.value = 'login'
  }

  async function signOut(reason?: AuthError) {
    let stored: string | null = null
    try {
      stored = localStorage.getItem(adminSessionKey)
    } catch {
      // The SDK uses in-memory storage when browser storage is unavailable.
    }
    busy.value = true
    closeAdmin()
    const reasons = reason ? [reason] : []
    messageKeys.value = reasons
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) {
        // An offline refresh can fail before the SDK reaches its local sign-out cleanup.
        if (stored !== null && localStorage.getItem(adminSessionKey) === stored) {
          localStorage.removeItem(adminSessionKey)
        }
        messageKeys.value = [...reasons, 'localSessionEnded']
      }
    } finally {
      busy.value = false
    }
  }

  async function verify(current: Session) {
    const check = ++revision
    session = current
    const { data, error, status } = await supabase.from('account_access')
      .select('role,status').eq('user_id', current.user.id).maybeSingle()
    if (check !== revision) return

    if (status === 401) {
      await signOut('sessionExpired')
    } else if (status === 403 || (!error && (data?.role !== 'admin' || data.status !== 'active'))) {
      await signOut('accessDenied')
    } else if (error) {
      email.value = ''
      messageKeys.value = ['accessCheckFailed']
      page.value = 'retry'
    } else {
      email.value = current.user.email ?? ''
      messageKeys.value = []
      page.value = 'admin'
    }
  }

  async function signIn(address: string, password: string) {
    if (busy.value) return
    busy.value = true
    messageKeys.value = []
    const attempt = ++revision
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: address, password })
      if (attempt !== revision) return
      if (error || !data.session) {
        if (isAuthRetryableFetchError(error)) {
          messageKeys.value = ['signInUnavailable']
        } else if (error?.status === 429) {
          messageKeys.value = ['tooManyAttempts']
        } else {
          messageKeys.value = ['invalidCredentials']
        }
        return
      }
      await verify(data.session)
    } finally {
      busy.value = false
    }
  }

  function retry() {
    if (!session || busy.value || page.value === 'loading') return
    page.value = 'loading'
    void verify(session)
  }

  function recheck() {
    if (page.value === 'admin' && session && !busy.value) void verify(session)
  }

  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) recheck()
  }

  function onStorage(event: StorageEvent) {
    if (event.key === adminSessionKey && event.newValue === null) closeAdmin()
  }

  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, current) => {
    if (event === 'SIGNED_OUT') {
      if (session && !busy.value) messageKeys.value = ['sessionEnded']
      closeAdmin()
      return
    }
    if (event === 'INITIAL_SESSION' && !current) {
      closeAdmin()
      return
    }
    if (!current || busy.value) return
    if (event === 'SIGNED_IN' && session?.access_token === current.access_token) return
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
      if (session && session.user.id !== current.user.id) {
        email.value = ''
        page.value = 'loading'
      }
      const scheduled = ++revision
      // Supabase must finish delivering the auth event before a Data API call reads the session.
      setTimeout(() => {
        if (scheduled === revision && !busy.value) void verify(current)
      }, 0)
    }
  })

  onMounted(() => {
    window.addEventListener('focus', recheck)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('storage', onStorage)
  })
  onUnmounted(() => {
    revision++
    subscription.unsubscribe()
    window.removeEventListener('focus', recheck)
    window.removeEventListener('pageshow', onPageShow)
    window.removeEventListener('storage', onStorage)
  })

  return { page, email, messageKeys, busy, signIn, signOut, retry }
}
