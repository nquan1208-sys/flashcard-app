<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DeckSummary } from './content.ts'

defineProps<{ rows: DeckSummary[] }>()
const { t, locale } = useI18n()
</script>

<template>
  <p v-if="!rows.length" role="status">{{ t('content.empty') }}</p>
  <div v-else class="overflow-x-auto" role="region" :aria-label="t('content.decks')" tabindex="0">
    <table class="w-full text-left">
      <thead>
        <tr>
          <th scope="col">{{ t('content.deck') }}</th>
          <th scope="col">{{ t('content.cardCount') }}</th>
          <th scope="col">{{ t('content.status') }}</th>
          <th scope="col">{{ t('content.updated') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="deck in rows" :key="deck.id">
          <th scope="row">
            <a class="underline" :href="'#deck/' + deck.id">
              <span :lang="locale === 'en' && deck.title_en ? 'en' : 'vi'">
                {{ locale === 'en' ? deck.title_en || deck.title : deck.title }}
              </span>
              <small v-if="locale === 'en' && !deck.title_en">{{ t('content.vietnamese') }}</small>
            </a>
            <small class="block font-normal">
              {{ [deck.level_name, locale === 'en' ? deck.topic_name_en || deck.topic_name : deck.topic_name].filter(Boolean).join(' · ') }}
            </small>
          </th>
          <td>{{ deck.card_count }}</td>
          <td>{{ t('content.statuses.' + deck.status) }}</td>
          <td><time :datetime="deck.updated_at">{{ new Intl.DateTimeFormat(locale).format(new Date(deck.updated_at)) }}</time></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
th, td { padding: 12px; border-bottom: 1px solid var(--divider); }
</style>
