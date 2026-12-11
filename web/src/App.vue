<script setup lang="ts">
import { en, vi } from '@nuxt/ui/locale'
import { computed, nextTick, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminBrand from './components/AdminBrand.vue'
import LanguagePicker from './components/LanguagePicker.vue'
import { useAdminSession } from './hooks/useAdminSession.ts'
import { saveAdminLocale } from './lib/i18n.ts'
import LoginScreen from './screens/login/LoginScreen.vue'
import AdminContent from './screens/decks/AdminContent.vue'

const { locale, t } = useI18n()
const { page, email, messageKeys, busy, signIn, signOut, retry } = useAdminSession()
const route = ref(readRoute())
const section = computed(() => route.value === '#overview' ? 'overview' : 'content.decks')
const message = computed(() => messageKeys.value.map(key => t(`authError.${key}`)).join(' '))

watch(locale, value => saveAdminLocale(value))
watchEffect(() => {
  document.documentElement.lang = locale.value
  document.title = `${t(page.value === 'admin' ? section.value : 'signIn')} · Nihongo Cards`
})

function focusMain() {
  document.getElementById('main')?.focus()
}

function readRoute() {
  const hash = location.hash
  return hash === '#decks' || hash === '#decks/new' ||
    /^#deck\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(hash)
    ? hash : '#overview'
}

function syncRoute() {
  route.value = readRoute()
  if (page.value === 'admin' && location.hash !== route.value) {
    history.replaceState(null, '', route.value)
  }
}

function dismissDirectCreate() {
  history.replaceState(null, '', '#decks')
  syncRoute()
}

watch([page, route], async ([current, currentRoute], [previous, previousRoute]) => {
  if (current === 'admin') syncRoute()
  if (current === 'admin' && (currentRoute === '#decks/new'
    || (previousRoute === '#decks/new' && currentRoute === '#decks'))) return
  if (previous === 'admin' || current === 'admin') {
    await nextTick()
    focusMain()
  }
})

onMounted(() => window.addEventListener('hashchange', syncRoute))
onUnmounted(() => window.removeEventListener('hashchange', syncRoute))
</script>

<template>
  <UApp :locale="locale === 'en' ? en : vi">
    <a class="skip" href="#main" @click.prevent="focusMain">{{ t('skipToMain') }}</a>

    <div v-if="page === 'admin'" class="shell">
      <aside class="sidebar">
        <a href="#overview"><AdminBrand /></a>
        <nav :aria-label="t('adminNavigation')">
          <UButton to="#overview" :aria-current="section === 'overview' ? 'page' : undefined" color="neutral" variant="ghost" class="nav-link">
            <span aria-hidden="true">▦</span> {{ t('overview') }}
          </UButton>
          <UButton to="#decks" :aria-current="section === 'content.decks' ? 'page' : undefined"
            color="neutral" variant="ghost" class="nav-link">
            <span aria-hidden="true">▤</span> {{ t('content.decks') }}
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
          <div class="crumb">{{ t('admin') }} <span aria-hidden="true">/</span> <strong>{{ t(section) }}</strong></div>
          <LanguagePicker />
        </header>
        <AdminContent :route="route" @auth-error="signOut" @dismiss-direct-create="dismissDirectCreate" />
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
