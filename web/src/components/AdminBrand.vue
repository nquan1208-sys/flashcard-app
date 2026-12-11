<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="brand">
    <span class="mark" lang="ja" aria-hidden="true">あ</span>
    <span>Nihongo Cards<small>{{ t('adminBrand') }}</small></span>
  </div>
</template>
