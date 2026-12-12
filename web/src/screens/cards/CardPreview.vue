<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminImage from '../../components/AdminImage.vue'
import { previewText } from '../../utils/cardContent.ts'
import type { CardKind, CardText, PreviewLocale } from '../../utils/cardContent.ts'

const props = defineProps<{ content: CardText; kind: CardKind; frontImage?: File | string | null; backImage?: File | string | null }>()
const emit = defineEmits<{ authError: [status: number] }>()
const { t, locale } = useI18n()
const language = ref<PreviewLocale>(locale.value === 'en' ? 'en' : 'vi')
const flipped = ref(false)
const reading = ref(true)
const answer = computed(() => previewText(props.content, 'back_text', language.value))
const details = computed(() => (['example_translation', 'content_note'] as const)
  .map(field => previewText(props.content, field, language.value)))

function resetFace() {
  flipped.value = false
}

defineExpose({ resetFace })
</script>

<template>
  <div class="preview">
    <div class="face" :class="{ back: flipped }" aria-live="polite">
      <small>{{ t(flipped ? 'cards.back' : 'cards.front_text') }}</small>
      <template v-if="flipped">
        <p v-if="answer.text" class="face-text">
          <span :lang="answer.language">{{ answer.text }}</span>
          <small v-if="answer.language !== language"> {{ t('cards.language.' + answer.language) }}</small>
        </p>
        <AdminImage v-if="backImage" :source="backImage" :label="t('media.back')" @auth-error="emit('authError', $event)" />
        <p v-if="content.reading" lang="ja">{{ content.reading }}</p>
        <p v-if="content.example_text" lang="ja">{{ content.example_text }}</p>
        <p v-if="content.example_reading" lang="ja">{{ content.example_reading }}</p>
        <template v-for="(line, index) in details" :key="index">
          <p v-if="line.text">
            <span :lang="line.language">{{ line.text }}</span>
            <small v-if="line.language !== language"> {{ t('cards.language.' + line.language) }}</small>
          </p>
        </template>
      </template>
      <template v-else>
        <AdminImage v-if="frontImage" :source="frontImage" :label="t('media.front')" @auth-error="emit('authError', $event)" />
        <p v-if="content.front_text" class="face-text" :lang="kind === 'vocabulary' ? 'ja' : undefined">{{ content.front_text }}</p>
        <p v-if="reading && content.reading" lang="ja">{{ content.reading }}</p>
      </template>
    </div>
    <div class="controls">
      <UButton type="button" color="neutral" variant="soft" class="button-soft" @click="flipped = !flipped">{{ t(flipped ? 'cards.flipBack' : 'cards.flip') }}</UButton>
      <label class="reading-toggle"><input v-model="reading" type="checkbox"> {{ t('cards.showReading') }}</label>
      <label class="preview-language"><span>{{ t('cards.previewLanguage') }}</span>
        <select v-model="language" class="admin-input">
          <option value="vi" lang="vi">Tiếng Việt</option>
          <option value="en" lang="en">English</option>
        </select>
      </label>
    </div>
  </div>
</template>

<style scoped src="./card-preview.css"></style>
