<script setup lang="ts">
import { en, vi } from '@nuxt/ui/locale'
import { computed, nextTick, onMounted, onUnmounted, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminBrand from './components/AdminBrand.vue'
import LanguagePicker from './components/LanguagePicker.vue'
import { useAdminSession } from './hooks/useAdminSession.ts'
import { saveAdminLocale } from './lib/i18n.ts'
import LoginScreen from './screens/login/LoginScreen.vue'
import OverviewScreen from './screens/overview/OverviewScreen.vue'

const { locale, t } = useI18n()
const { page, email, messageKeys, busy, signIn, signOut, retry } = useAdminSession()
const message = computed(() => messageKeys.value.map(key => t(`authError.${key}`)).join(' '))

watch(locale, value => saveAdminLocale(value))
watchEffect(() => {
  document.documentElement.lang = locale.value
  document.title = `${t(page.value === 'admin' ? 'overview' : 'signIn')} · Nihongo Cards`
})

function focusMain() {
  document.getElementById('main')?.focus()
}

watch(page, async (current, previous) => {
  if (current === 'admin') {
    normalizeOverview()
  }
  if (previous === 'admin' || current === 'admin') {
    await nextTick()
    focusMain()
  }
})

function normalizeOverview() {
  if (page.value === 'admin' && location.hash !== '#overview') {
    history.replaceState(null, '', '#overview')
  }
}

onMounted(() => window.addEventListener('hashchange', normalizeOverview))
onUnmounted(() => window.removeEventListener('hashchange', normalizeOverview))
</script>

<template>
  <UApp :locale="locale === 'en' ? en : vi">
    <a class="skip" href="#main" @click.prevent="focusMain">{{ t('skipToMain') }}</a>

    <div v-if="page === 'admin'" class="shell">
      <aside class="sidebar">
        <a href="#overview"><AdminBrand /></a>
        <nav :aria-label="t('adminNavigation')">
          <UButton to="#overview" aria-current="page" color="neutral" variant="ghost" class="nav-link">
            <span aria-hidden="true">▦</span> {{ t('overview') }}
          </UButton>
        </nav>
        <div class="account">
          <div class="identity">
            <span class="avatar" aria-hidden="true">AD</span>
            <div><strong>{{ t('administrator') }}</strong><small>{{ email }}</small></div>
          </div>
          <UButton color="neutral" variant="ghost" class="logout" @click="signOut()">{{ t('signOut') }}</UButton>
        </div>
      </aside>
      <div class="workspace">
        <header class="topbar">
          <div>{{ t('admin') }} <span aria-hidden="true">/</span> <strong>{{ t('overview') }}</strong></div>
          <LanguagePicker />
        </header>
        <OverviewScreen />
      </div>
    </div>

    <LoginScreen
      v-else
      :page="page"
      :message="message"
      :busy="busy"
      @sign-in="signIn"
      @retry="retry"
      @sign-out="signOut()"
    />
  </UApp>
</template>
