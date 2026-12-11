<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { locale, t } = useI18n()
</script>

<template>
  <label class="language-picker">
    <span>{{ t('language') }}</span>
    <select v-model="locale">
      <option value="vi" lang="vi">Tiếng Việt</option>
      <option value="en" lang="en">English</option>
    </select>
  </label>
</template>

<style scoped>
.language-picker { display: inline-flex; align-items: center; flex-wrap: wrap; gap: .4rem; font-size: .875rem; }
.language-picker select {
  appearance: auto;
  max-width: 100%;
  min-height: 32px;
  padding-inline: 8px;
  border: 1px solid var(--input-border);
  border-radius: 8px;
  background: var(--canvas);
  color: var(--ink);
  font: inherit;
}
</style>
