<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AdminImage from '../../components/AdminImage.vue'
import type { DeckSummary } from '../../utils/deckContent.ts'

defineProps<{ rows: DeckSummary[] }>()
const emit = defineEmits<{ authError: [status: number] }>()
const { t, locale } = useI18n()
</script>

<template>
  <p v-if="!rows.length" class="empty" role="status">{{ t('content.empty') }}</p>
  <div v-else class="table-scroll" role="region" :aria-label="t('content.decks')" tabindex="0">
    <table class="w-full text-left">
      <thead>
        <tr>
          <th scope="col">{{ t('content.deck') }}</th>
          <th scope="col">{{ t('content.cardCount') }}</th>
          <th scope="col">{{ t('content.status') }}</th>
          <th scope="col">{{ t('content.updated') }}</th>
          <th scope="col">{{ t('content.actions') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="deck in rows" :key="deck.id">
          <th scope="row">
            <div class="item">
              <span class="thumb" aria-hidden="true">
                <AdminImage :source="deck.cover_asset_id" label="" @auth-error="emit('authError', $event)">
                  <template #fallback><span lang="ja">あ</span></template>
                </AdminImage>
              </span>
              <div>
                <strong :lang="locale === 'en' && deck.title_en ? 'en' : 'vi'">
                  {{ locale === 'en' ? deck.title_en || deck.title : deck.title }}
                </strong>
                <small v-if="locale === 'en' && !deck.title_en">{{ t('content.vietnamese') }}</small>
                <small v-if="deck.level_name || deck.topic_name || deck.topic_name_en">
                  {{ [deck.level_name, locale === 'en' ? deck.topic_name_en || deck.topic_name : deck.topic_name].filter(Boolean).join(' · ') }}
                </small>
              </div>
            </div>
          </th>
          <td>{{ deck.card_count }}</td>
          <td><UBadge color="neutral" variant="soft" class="status-badge" :class="deck.status">
            {{ t('content.statuses.' + deck.status) }}
          </UBadge></td>
          <td><time :datetime="deck.updated_at">{{ new Intl.DateTimeFormat(locale).format(new Date(deck.updated_at)) }}</time></td>
          <td>
            <UButton :to="'#deck/' + deck.id" color="neutral" variant="outline" class="button-outline">
              {{ t('content.open') }} <span aria-hidden="true">→</span>
              <span class="sr-only" :lang="locale === 'en' && deck.title_en ? 'en' : 'vi'">
                {{ locale === 'en' ? deck.title_en || deck.title : deck.title }}
              </span>
            </UButton>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./deck-table.css"></style>
