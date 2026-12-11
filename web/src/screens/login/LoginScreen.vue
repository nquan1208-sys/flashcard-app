<script setup lang="ts">
import { reactive } from 'vue'
import AdminBrand from '../../components/AdminBrand.vue'
import FlashcardArt from '../../components/FlashcardArt.vue'

defineProps<{
  page: 'loading' | 'login' | 'retry'
  message: string
  busy: boolean
}>()

const emit = defineEmits<{
  signIn: [email: string, password: string]
  retry: []
  signOut: []
}>()

const form = reactive({ email: '', password: '' })

function submit() {
  const password = form.password
  form.password = ''
  emit('signIn', form.email.trim(), password)
}
</script>

<template>
  <main id="main" class="login" tabindex="-1">
    <section class="login-main">
      <AdminBrand />
      <h1>Đăng nhập</h1>
      <p>Truy cập web quản trị bộ thẻ tiếng Nhật.</p>
      <p v-if="page === 'loading'" class="login-feedback" role="status">Đang kiểm tra phiên đăng nhập…</p>
      <div v-else-if="page === 'retry'" class="login-feedback">
        <UAlert color="error" variant="soft" :description="message" role="alert" />
        <UButton class="primary-button" block @click="emit('retry')">Thử lại</UButton>
        <UButton color="neutral" variant="ghost" block @click="emit('signOut')">Đăng xuất</UButton>
      </div>
      <UForm v-else :state="form" class="login-feedback" @submit="submit">
        <UFormField label="Email" name="email" required>
          <UInput v-model="form.email" name="email" type="email" autocomplete="username" required class="w-full" size="lg" />
        </UFormField>
        <UFormField label="Mật khẩu" name="password" required>
          <UInput v-model="form.password" name="password" type="password" autocomplete="current-password" required class="w-full" size="lg" />
        </UFormField>
        <UAlert v-if="message" color="error" variant="soft" :description="message" role="alert" />
        <UButton type="submit" :loading="busy" :disabled="busy" class="primary-button" block>Đăng nhập</UButton>
      </UForm>
    </section>
    <section class="login-side">
      <FlashcardArt />
      <h2>Bộ thẻ tiếng Nhật</h2>
      <p>Soạn thẻ, kiểm tra hai mặt và xuất bản.</p>
    </section>
  </main>
</template>

<style scoped>
.login {
  width: min(100% - 32px, 960px);
  margin: clamp(24px, 11vh, 110px) auto 24px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid var(--divider);
  background: var(--canvas);
}
.login-main { padding: clamp(24px, 5vw, 52px); min-width: 0; }
.login h1 { font-size: 36px; margin: 32px 0 8px; }
.login-feedback { display: grid; gap: 16px; margin-top: 22px; }
.login-side { background: var(--surface); padding: 36px; display: grid; align-content: center; justify-items: center; gap: 24px; text-align: center; }
.login-side :deep(.hero-art) { width: min(100%, 300px); }
.login-side :deep(.hero-art::before) { inset: -9% 0; }
.login-side h2 { max-width: 16ch; }
.primary-button {
  --ui-primary: var(--peach);
  --ui-text-inverted: var(--ink);
  min-height: 42px;
  border-radius: 999px;
  font-weight: 750;
}
.primary-button:hover:enabled { background: var(--peach-hover); }

@media (max-width: 560px) {
  .login { grid-template-columns: 1fr; }
  .login-side { display: none; }
}
</style>
