<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import FlashcardArt from '../../components/FlashcardArt.vue'

const { t } = useI18n()
const emit = defineEmits<{ create: [event: MouseEvent] }>()
</script>

<template>
  <div class="overview">
    <section class="hero">
      <div>
        <h1>{{ t('overviewTitle') }}</h1>
        <p>{{ t('overviewDescription') }}</p>
        <UButton class="button-primary" @click="emit('create', $event)">
          <span aria-hidden="true">＋</span>{{ t('content.create') }}
        </UButton>
      </div>
      <FlashcardArt />
    </section>
    <slot />
  </div>
</template>

<style scoped src="./overview.css"></style>
