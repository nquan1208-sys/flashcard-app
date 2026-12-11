<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import FlashcardArt from '../../components/FlashcardArt.vue'

const { t } = useI18n()
</script>

<template>
  <div class="overview">
    <section class="hero">
      <div>
        <h1>{{ t('overviewTitle') }}</h1>
        <p>{{ t('overviewDescription') }}</p>
        <UButton to="#decks/new" class="mt-4">{{ t('content.create') }}</UButton>
      </div>
      <FlashcardArt />
    </section>
    <slot />
  </div>
</template>

<style scoped src="./overview.css"></style>
