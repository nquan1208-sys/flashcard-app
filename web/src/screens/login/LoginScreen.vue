<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminBrand from '../../components/AdminBrand.vue'
import FlashcardArt from '../../components/FlashcardArt.vue'
import LanguagePicker from '../../components/LanguagePicker.vue'
import { loginSchema } from '../../utils/formValidation.ts'

const props = defineProps<{
  page: 'loading' | 'login' | 'retry'
  message: string
  busy: boolean
}>()

const emit = defineEmits<{
  signIn: [email: string, password: string]
  retry: []
  signOut: []
}>()

const { t } = useI18n()
const form = reactive({ email: '', password: '' })
const schema = computed(() => loginSchema(key => t('validation.' + key)))
const fieldUi = { container: 'mt-[6px]' }

function submit({ data }: FormSubmitEvent<typeof form>) {
  if (props.busy) return
  form.password = ''
  emit('signIn', data.email, data.password)
}
</script>

<template>
  <main id="main" class="login" tabindex="-1">
    <section class="login-main">
      <AdminBrand />
      <LanguagePicker />
      <h1>{{ t('signIn') }}</h1>
      <p>{{ t('loginIntro') }}</p>
      <p v-if="page === 'loading'" class="login-feedback" role="status">{{ t('checkSession') }}</p>
      <div v-else-if="page === 'retry'" class="login-feedback">
        <p class="form-error" role="alert">{{ message }}</p>
        <UButton class="button-primary" block @click="emit('retry')">{{ t('retry') }}</UButton>
        <UButton color="neutral" variant="ghost" block @click="emit('signOut')">{{ t('signOut') }}</UButton>
      </div>
      <UForm v-else :state="form" :schema="schema" novalidate class="login-feedback" @submit="submit">
        <UFormField :label="t('email')" name="email" required :ui="fieldUi">
          <UInput v-model="form.email" name="email" type="email" autocomplete="username" required class="w-full" :ui="{ base: 'admin-input' }" />
        </UFormField>
        <UFormField :label="t('password')" name="password" required :ui="fieldUi">
          <UInput v-model="form.password" name="password" type="password" autocomplete="current-password" required class="w-full" :ui="{ base: 'admin-input' }" />
        </UFormField>
        <p v-if="message" class="form-error" role="alert">{{ message }}</p>
        <UButton type="submit" :loading="busy" :disabled="busy" class="button-primary" block>{{ t('signIn') }}</UButton>
      </UForm>
    </section>
    <section class="login-side">
      <FlashcardArt />
      <h2>{{ t('loginArtTitle') }}</h2>
      <p>{{ t('loginArtDescription') }}</p>
    </section>
  </main>
</template>

<style scoped src="./login.css"></style>
