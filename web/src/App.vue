<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, watch } from 'vue'
import AdminBrand from './components/AdminBrand.vue'
import FlashcardArt from './components/FlashcardArt.vue'
import { useAdminSession } from './lib/useAdminSession.ts'
import LoginScreen from './screens/login/LoginScreen.vue'

const { page, email, message, busy, signIn, signOut, retry } = useAdminSession()
function focusMain() {
  document.getElementById('main')?.focus()
}

watch(page, async (current, previous) => {
  document.title = `${current === 'admin' ? 'Tổng quan' : 'Đăng nhập'} · Nihongo Cards`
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
  <UApp>
    <a class="skip" href="#main" @click.prevent="focusMain">Đến nội dung chính</a>

    <div v-if="page === 'admin'" class="shell">
      <aside class="sidebar">
        <a href="#overview"><AdminBrand /></a>
        <nav aria-label="Điều hướng quản trị">
          <UButton to="#overview" aria-current="page" color="neutral" variant="ghost" class="nav-link">
            <span aria-hidden="true">▦</span> Tổng quan
          </UButton>
        </nav>
        <div class="account">
          <div class="identity">
            <span class="avatar" aria-hidden="true">AD</span>
            <div><strong>Quản trị viên</strong><small>{{ email }}</small></div>
          </div>
          <UButton color="neutral" variant="ghost" class="logout" @click="signOut()">Đăng xuất</UButton>
        </div>
      </aside>
      <div class="workspace">
        <header class="topbar">Quản trị <span aria-hidden="true">/</span> <strong>Tổng quan</strong></header>
        <main id="main" class="overview" tabindex="-1">
          <section class="hero">
            <div>
              <h1>Tổng quan nội dung</h1>
              <p>Quản lý bộ thẻ tiếng Nhật từ bản nháp đến thư viện người học.</p>
            </div>
            <FlashcardArt />
          </section>
        </main>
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
