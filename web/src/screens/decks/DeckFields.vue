<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ImageField from '../../components/ImageField.vue'
import type { ImageChoice } from '../../lib/adminMedia.ts'
import type { DeckDetail, DeckForm } from '../../utils/deckContent.ts'

defineProps<Pick<DeckDetail, 'levels' | 'topics'> & { disabled: boolean; savedCover?: string | null }>()
const emit = defineEmits<{ authError: [status: number] }>()
const form = defineModel<DeckForm>({ required: true })
const cover = defineModel<ImageChoice>('cover')
const { t, locale } = useI18n()
const textFields = ['title', 'title_en', 'description', 'description_en'] as const
</script>

<template>
  <fieldset :disabled="disabled" class="fields">
    <UFormField v-for="key in textFields" :key="key" class="full" :label="t('content.' + key)"
      :name="key" :required="key === 'title'">
      <UInput v-if="key.startsWith('title')" v-model="form[key]" class="w-full" :ui="{ base: 'admin-input' }"
        :required="key === 'title'" maxlength="100" :lang="key.endsWith('_en') ? 'en' : 'vi'" />
      <UTextarea v-else v-model="form[key]" class="w-full" :ui="{ base: 'admin-input' }"
        maxlength="2000" :rows="2" :lang="key.endsWith('_en') ? 'en' : 'vi'" />
      <small v-if="locale === 'en' && key === 'title_en' && !form.title_en.trim() && form.title.trim()">
        {{ t('content.vietnamese') }} <span lang="vi">{{ form.title }}</span>
      </small>
      <small v-if="locale === 'en' && key === 'description_en' && !form.description_en.trim() && form.description.trim()">
        {{ t('content.vietnamese') }} <span lang="vi">{{ form.description }}</span>
      </small>
    </UFormField>
    <UFormField :label="t('content.level_id')" name="level_id" required>
      <USelect :model-value="form.level_id || undefined" class="admin-input" :disabled="disabled"
        :placeholder="t('content.chooseLevel')" required
        :items="levels.map(level => ({ value: level.id, label: level.name }))"
        @update:model-value="form.level_id = $event" />
    </UFormField>
    <UFormField :label="t('content.topic_id')" name="topic_id">
      <USelect :model-value="form.topic_id || 'none'" class="admin-input" :disabled="disabled"
        :items="[{ value: 'none', label: t('content.noTopic') },
          ...topics.map(topic => ({ value: topic.id, label: locale === 'en' ? topic.name_en || topic.name : topic.name }))]"
        @update:model-value="form.topic_id = $event === 'none' ? '' : $event" />
    </UFormField>
    <ImageField v-model="cover" class="full" :saved="savedCover" :label="t('media.cover')" @auth-error="emit('authError', $event)" />
  </fieldset>
</template>

<style scoped src="./deck-fields.css"></style>
