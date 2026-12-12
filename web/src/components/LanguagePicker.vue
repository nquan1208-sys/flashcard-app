<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { locale, t } = useI18n()
</script>

<template>
  <label class="language-picker">
    <span>{{ t('language') }}</span>
    <select v-model="locale" class="admin-input">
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
  font: inherit;
}
</style>
