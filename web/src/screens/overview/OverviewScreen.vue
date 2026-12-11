<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import FlashcardArt from '../../components/FlashcardArt.vue'

const { t } = useI18n()
</script>

<template>
  <main id="main" class="overview" tabindex="-1">
    <section class="hero">
      <div>
        <h1>{{ t('overviewTitle') }}</h1>
        <p>{{ t('overviewDescription') }}</p>
      </div>
      <FlashcardArt />
    </section>
  </main>
</template>

<style scoped src="./overview.css"></style>
