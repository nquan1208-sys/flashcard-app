<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AuthError } from '../../lib/i18n.ts'
import ImageField from '../../components/ImageField.vue'
import { ImageRequestError, uploadImage } from '../../lib/adminMedia.ts'
import type { ImageChoice } from '../../lib/adminMedia.ts'
import { supabase } from '../../lib/supabase.ts'
import CardManager from '../cards/CardManager.vue'
import OverviewScreen from '../overview/OverviewScreen.vue'
import type { DeckDetail, DeckForm, DeckList, DeckStatus, Overview, SavedDeck } from '../../utils/deckContent.ts'
import DeckTable from './DeckTable.vue'

const props = defineProps<{ route: string }>()
const emit = defineEmits<{ authError: [reason: AuthError] }>()
const { t, locale } = useI18n()
const statuses: DeckStatus[] = ['draft', 'published', 'archived', 'withdrawn']
const textFields = ['title', 'title_en', 'description', 'description_en'] as const

const overview = ref<Overview>()
const list = ref<DeckList>()
const catalogs = ref<DeckDetail>()
const detail = ref<DeckDetail>()
const filters = ref({ p_query: '', p_status: '', p_level_id: '', p_topic_id: '' })
const request = ref({ ...filters.value, page: 1 })
const refresh = ref(0)
const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const saveError = ref('')
const imageError = ref('')
const cover = ref<ImageChoice>()
const conflicted = ref(false)
const saved = ref(false)
const deckMetaSaves = ref(0)
let saveGeneration = 0
const form = ref<DeckForm>({
  title: '', title_en: '', description: '', description_en: '', level_id: '', topic_id: '',
})

function handleAuth(status: number) {
  if (status !== 401 && status !== 403) return false
  emit('authError', status === 401 ? 'sessionExpired' : 'accessDenied')
  return true
}

function advanceDeckVersion(before: number, after: number) {
  const deck = detail.value?.deck
  if (deck?.row_version === before) deck.row_version = after
}

function updateDeckStatus(status: DeckStatus) {
  if (detail.value?.deck) detail.value.deck.status = status
}

const deckId = computed(() => props.route.startsWith('#deck/') ? props.route.slice(6) : null)

watch(() => props.route, () => {
  saveGeneration++
  saved.value = false
  imageError.value = ''
  cover.value = undefined
  saving.value = false
  saveError.value = ''
  conflicted.value = false
  overview.value = undefined
  list.value = undefined
  detail.value = undefined
  if (props.route === '#decks') {
    catalogs.value = undefined
    request.value = { ...filters.value, page: 1 }
  }
})

watch([() => props.route, request, refresh], async ([route, filter], _, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  loading.value = true
  loadError.value = ''
  try {
    if (route === '#overview') {
      const result = await supabase.rpc('admin_deck_overview')
      if (!current || handleAuth(result.status)) return
      if (result.error) throw result.error
      overview.value = result.data as Overview
    } else if (route === '#decks') {
      const catalogRequest = catalogs.value ? null
        : supabase.rpc('admin_deck_detail', { p_id: null })
      const [result, catalog] = await Promise.all([
        supabase.rpc('admin_list_decks', {
          p_query: filter.p_query,
          p_status: filter.p_status || null,
          p_level_id: filter.p_level_id || null,
          p_topic_id: filter.p_topic_id || null,
          p_page: filter.page,
        }),
        catalogRequest,
      ])
      if (!current || handleAuth(result.status) || (catalog && handleAuth(catalog.status))) return
      if (result.error || catalog?.error) throw result.error ?? catalog?.error
      if (catalog) catalogs.value = catalog.data as DeckDetail
      list.value = result.data as DeckList
    } else {
      const result = await supabase.rpc('admin_deck_detail', { p_id: deckId.value })
      if (!current || handleAuth(result.status)) return
      if (result.status === 404) {
        loadError.value = 'notFound'
        return
      }
      if (result.error) throw result.error
      const data = result.data as DeckDetail
      const { deck, levels, topics } = data
      detail.value = data
      cover.value = undefined
      imageError.value = ''
      form.value = {
        title: deck?.title ?? '',
        title_en: deck?.title_en ?? '',
        description: deck?.description ?? '',
        description_en: deck?.description_en ?? '',
        level_id: levels.find(level => level.id === deck?.level_id)?.id ?? '',
        topic_id: topics.find(topic => topic.id === deck?.topic_id)?.id ?? '',
      }
      conflicted.value = false
      saveError.value = ''
    }
  } catch {
    if (current) loadError.value = 'loadError'
  } finally {
    if (current) loading.value = false
  }
}, { immediate: true })

onUnmounted(() => { saveGeneration++ })

async function save() {
  if (saving.value || conflicted.value || loading.value || !detail.value) return
  const generation = ++saveGeneration
  const deck = detail.value.deck
  const fields = {
    p_title: form.value.title.trim(),
    p_title_en: form.value.title_en.trim(),
    p_description: form.value.description.trim(),
    p_description_en: form.value.description_en.trim(),
    p_level_id: form.value.level_id || null,
    p_topic_id: form.value.topic_id || null,
  }
  saved.value = false
  saveError.value = ''
  imageError.value = ''
  if (!fields.p_title || !fields.p_level_id) {
    saveError.value = 'invalid'
    return
  }
  saving.value = true
  try {
    const coverId = await uploadImage(cover.value)
    if (generation !== saveGeneration) return
    const payload = { ...fields, p_images: { cover_asset_id: coverId } }
    const result = await (deck
      ? supabase.rpc('admin_update_deck', { ...payload, p_id: deck.id, p_expected_version: deck.row_version })
      : supabase.rpc('admin_create_deck', payload))
    if (generation !== saveGeneration || handleAuth(result.status)) return
    if (result.status === 409) {
      conflicted.value = true
      saveError.value = 'conflict'
    } else if (result.error?.message === 'Image is unavailable') {
      imageError.value = 'unavailableImage'
    } else if (result.error) {
      saveError.value = result.status === 400 ? 'invalid' : result.status === 404 ? 'notFound' : 'saveError'
    } else if (deck) {
      saved.value = true
      deckMetaSaves.value++
      refresh.value++
    } else {
      location.hash = '#deck/' + (result.data as SavedDeck).id
    }
  } catch (error) {
    if (generation !== saveGeneration) return
    if (error instanceof ImageRequestError) {
      if (!handleAuth(error.status)) imageError.value = error.code
    } else {
      saveError.value = 'saveError'
    }
  } finally {
    if (generation === saveGeneration) saving.value = false
  }
}
</script>

<template>
  <main id="main" tabindex="-1">
    <OverviewScreen v-if="route === '#overview'">
      <template v-if="overview && !loading && !loadError">
        <dl class="stats" :aria-label="t('overviewTitle')">
          <div v-for="key in (['official_count', 'draft_count', 'published_count', 'card_count'] as const)" :key="key" class="panel">
            <dt>{{ t('content.metrics.' + key) }}</dt>
            <dd class="text-3xl font-bold">{{ overview[key] }}</dd>
          </div>
        </dl>
        <section class="panel">
          <div class="actions">
            <h2>{{ t('content.recent') }}</h2>
            <UButton to="#decks" variant="ghost">{{ t('content.viewAll') }}</UButton>
          </div>
          <DeckTable :rows="overview.recent" />
        </section>
      </template>
    </OverviewScreen>

    <div v-else class="content">
      <div class="actions">
        <h1>{{ t(route === '#decks' ? 'content.official' : deckId ? 'content.edit' : 'content.create') }}</h1>
        <UButton v-if="route === '#decks'" to="#decks/new">{{ t('content.create') }}</UButton>
        <UButton v-else to="#decks" variant="ghost">{{ t('content.viewAll') }}</UButton>
      </div>

      <form v-if="route === '#decks' && catalogs" class="panel filters"
        @submit.prevent="request = { ...filters, page: 1 }">
        <label>{{ t('content.search') }}
          <input v-model="filters.p_query" type="search" :placeholder="t('content.searchHint')">
        </label>
        <label>{{ t('content.status') }}
          <select v-model="filters.p_status">
            <option value="">{{ t('content.all') }}</option>
            <option v-for="status in statuses" :key="status" :value="status">{{ t('content.statuses.' + status) }}</option>
          </select>
        </label>
        <label>{{ t('content.level_id') }}
          <select v-model="filters.p_level_id">
            <option value="">{{ t('content.all') }}</option>
            <option v-for="level in catalogs.levels" :key="level.id" :value="level.id">{{ level.name }}</option>
          </select>
        </label>
        <label>{{ t('content.topic_id') }}
          <select v-model="filters.p_topic_id">
            <option value="">{{ t('content.all') }}</option>
            <option v-for="topic in catalogs.topics" :key="topic.id" :value="topic.id">
              {{ locale === 'en' ? topic.name_en || topic.name : topic.name }}
            </option>
          </select>
        </label>
        <UButton type="submit">{{ t('content.search') }}</UButton>
      </form>
      <section v-if="route === '#decks' && list && !loading && !loadError" class="panel">
        <DeckTable :rows="list.rows" />
        <div class="actions mt-3">
          <p role="status">{{ t('content.results', { count: list.total }) }}</p>
          <div class="flex gap-2">
            <UButton variant="outline" :disabled="request.page <= 1"
              @click="request = { ...request, page: request.page - 1 }">{{ t('content.previous') }}</UButton>
            <UButton variant="outline" :disabled="request.page * 25 >= list.total"
              @click="request = { ...request, page: request.page + 1 }">{{ t('content.next') }}</UButton>
          </div>
        </div>
      </section>

      <form v-if="detail && route !== '#decks'" class="panel" @submit.prevent="save">
        <p v-if="detail.deck">{{ t('content.statuses.' + detail.deck.status) }}</p>
        <fieldset :disabled="saving || loading" class="fields my-4">
          <label v-for="key in textFields" :key="key">
            {{ t('content.' + key) }}
            <input v-if="key.startsWith('title')" v-model="form[key]"
              :required="key === 'title'" maxlength="100" :lang="key.endsWith('_en') ? 'en' : 'vi'">
            <textarea v-else v-model="form[key]" maxlength="2000" rows="4" :lang="key.endsWith('_en') ? 'en' : 'vi'" />
            <small v-if="locale === 'en' && key === 'title_en' && !form.title_en.trim() && form.title.trim()">
              {{ t('content.vietnamese') }} <span lang="vi">{{ form.title }}</span>
            </small>
            <small v-if="locale === 'en' && key === 'description_en' && !form.description_en.trim() && form.description.trim()">
              {{ t('content.vietnamese') }} <span lang="vi">{{ form.description }}</span>
            </small>
          </label>
          <label>{{ t('content.level_id') }}
            <select v-model="form.level_id" required>
              <option value="" disabled>{{ t('content.chooseLevel') }}</option>
              <option v-for="level in detail.levels" :key="level.id" :value="level.id">{{ level.name }}</option>
            </select>
          </label>
          <label>{{ t('content.topic_id') }}
            <select v-model="form.topic_id">
              <option value="">{{ t('content.noTopic') }}</option>
              <option v-for="topic in detail.topics" :key="topic.id" :value="topic.id">
                {{ locale === 'en' ? topic.name_en || topic.name : topic.name }}
              </option>
            </select>
          </label>
          <ImageField v-model="cover" :saved="detail.deck?.cover_asset_id" :label="t('media.cover')" @auth-error="handleAuth" />
        </fieldset>
        <p v-if="imageError" role="alert" class="mb-2">{{ t('media.' + imageError) }}</p>
        <p v-if="saveError" role="alert" class="mb-2">{{ t('content.' + saveError) }}</p>
        <p v-if="saved && !loading && !loadError" role="status" class="mb-2">{{ t('content.saved') }}</p>
        <UButton type="submit" :loading="saving" :disabled="conflicted || loading || !!loadError">
          {{ t(deckId ? 'content.save' : 'content.createDraft') }}
        </UButton>
        <UButton v-if="conflicted" type="button" variant="ghost" :disabled="loading" @click="refresh++">
          {{ t('content.reload') }}
        </UButton>
      </form>
      <CardManager v-if="detail?.deck" :key="detail.deck.id" :deck-id="detail.deck.id"
        :disabled="saving || loading || !!loadError" :metadata-saves="deckMetaSaves"
        @auth-error="handleAuth" @deck-version="advanceDeckVersion" @deck-status="updateDeckStatus" />
    </div>

    <div v-if="loading || loadError" class="content pt-0">
      <p v-if="loading" role="status">{{ t('content.loading') }}</p>
      <template v-else>
        <p role="alert">{{ t('content.' + loadError) }}</p>
        <UButton v-if="loadError !== 'notFound'" variant="ghost" @click="refresh++">{{ t('retry') }}</UButton>
      </template>
    </div>
  </main>
</template>

<style scoped src="./admin-content.css"></style>
