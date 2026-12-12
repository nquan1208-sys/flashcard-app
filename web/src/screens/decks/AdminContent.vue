<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminImage from '../../components/AdminImage.vue'
import type { AuthError } from '../../lib/i18n.ts'
import { ImageRequestError, uploadImage } from '../../lib/adminMedia.ts'
import type { ImageChoice } from '../../lib/adminMedia.ts'
import { supabase } from '../../lib/supabase.ts'
import CardManager from '../cards/CardManager.vue'
import ContentStatusMenu from '../cards/ContentStatusMenu.vue'
import OverviewScreen from '../overview/OverviewScreen.vue'
import type { DeckDetail, DeckForm, DeckList, DeckStatus, Overview, SavedDeck } from '../../utils/deckContent.ts'
import { deckSchema } from '../../utils/formValidation.ts'
import DeckTable from './DeckTable.vue'
import DeckFields from './DeckFields.vue'

const props = defineProps<{ route: string }>()
const emit = defineEmits<{ authError: [reason: AuthError]; dismissDirectCreate: [] }>()
const { t, locale } = useI18n()
const statuses: DeckStatus[] = ['draft', 'published', 'archived', 'withdrawn']
const metrics = [
  ['official_count', '▤'], ['draft_count', '◷'], ['published_count', '✓'], ['card_count', '▥'],
] as const

const overview = ref<Overview>()
const list = ref<DeckList>()
const catalogs = ref<DeckDetail>()
const catalogError = ref(false)
const catalogRefresh = ref(0)
const detail = ref<DeckDetail>()
const request = ref({ p_query: '', p_status: '', p_level_id: '', p_topic_id: '', page: 1, delay: 0 })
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
const emptyForm = (): DeckForm => ({
  title: '', title_en: '', description: '', description_en: '', level_id: '', topic_id: '',
})
const form = ref(emptyForm())
const schema = computed(() => deckSchema((key, limit) => t('validation.' + key, { limit })))
const editor = ref<'create' | 'edit'>()
const listTitle = ref<HTMLElement>()
const detailTitle = ref<HTMLElement>()
let editorOrigin: HTMLElement | undefined
let editVersion: number | undefined
const view = computed(() => props.route === '#decks/new' ? '#decks' : props.route)
const needsCatalogs = computed(() => view.value === '#decks' || editor.value === 'create')
const editorCatalogs = computed(() => editor.value === 'create' ? catalogs.value : detail.value)
const deck = computed(() => detail.value?.deck)
const level = computed(() => detail.value?.levels.find(level => level.id === deck.value?.level_id))
const topic = computed(() => detail.value?.topics.find(topic => topic.id === deck.value?.topic_id))
const deckDescription = computed(() => (locale.value === 'en' && deck.value?.description_en) || deck.value?.description)

watch(detailTitle, title => {
  if (document.activeElement?.id === 'main') title?.focus()
}, { flush: 'post' })

function resetEditor() {
  saveGeneration++
  form.value = emptyForm()
  saved.value = false
  imageError.value = ''
  cover.value = undefined
  saving.value = false
  saveError.value = ''
  conflicted.value = false
}

function openCreate(event?: MouseEvent) {
  resetEditor()
  editorOrigin = event?.currentTarget as HTMLElement | undefined
  editor.value = 'create'
}

function populateEditor() {
  if (!deck.value) return
  const { title, title_en, description, description_en, row_version } = deck.value
  form.value = {
    title: title ?? '', title_en: title_en ?? '',
    description: description ?? '', description_en: description_en ?? '',
    level_id: level.value?.id ?? '', topic_id: topic.value?.id ?? '',
  }
  editVersion = row_version
  cover.value = undefined
  imageError.value = ''
  saveError.value = ''
  conflicted.value = false
}

function openEdit(event: MouseEvent) {
  resetEditor()
  editorOrigin = event.currentTarget as HTMLElement
  populateEditor()
  editor.value = 'edit'
}

function closeEditor(open: boolean) {
  if (open || saving.value) return
  editor.value = undefined
  if (props.route === '#decks/new') emit('dismissDirectCreate')
}

function restoreEditorFocus(event: Event) {
  event.preventDefault()
  if (editor.value) return
  const origin = editorOrigin
  editorOrigin = undefined
  void nextTick(() => {
    if (origin?.isConnected && !origin.matches(':disabled')) origin.focus()
    else (detailTitle.value ?? listTitle.value ?? document.getElementById('main'))?.focus()
  })
}

function changeFilter(key: 'p_query' | 'p_status' | 'p_level_id' | 'p_topic_id', value: string) {
  if (value === request.value[key]) return
  request.value = { ...request.value, [key]: value, page: 1, delay: key === 'p_query' ? 250 : 0 }
}

function goToPage(page: number) {
  request.value = { ...request.value, page, delay: 0 }
}

function retryLoad() {
  if (view.value === '#decks' && !catalogs.value) catalogRefresh.value++
  refresh.value++
}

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

const deckId = computed(() => view.value.startsWith('#deck/') ? view.value.slice(6) : null)

watch(view, () => {
  editor.value = undefined
  resetEditor()
  overview.value = undefined
  list.value = undefined
  detail.value = undefined
  if (view.value === '#decks') goToPage(1)
})

watch(() => props.route, route => {
  if (route === '#decks/new') openCreate()
  else if (editor.value === 'create' && !editorOrigin) editor.value = undefined
}, { immediate: true })

watch([needsCatalogs, catalogRefresh], async ([needed], _, onCleanup) => {
  if (!needed || catalogs.value) return
  let current = true
  onCleanup(() => { current = false })
  catalogError.value = false
  try {
    const result = await supabase.rpc('admin_deck_detail', { p_id: null })
    if (!current || handleAuth(result.status)) return
    if (result.error) throw result.error
    catalogs.value = result.data as DeckDetail
  } catch {
    if (current) catalogError.value = true
  }
}, { immediate: true })

watch([view, request, refresh], async ([route, filter], previous, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  loading.value = true
  loadError.value = ''
  if (route === '#decks' && filter !== previous?.[1] && filter.delay) {
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, filter.delay)
      onCleanup(() => { clearTimeout(timer); resolve() })
    })
    if (!current) return
  }
  try {
    if (route === '#overview') {
      const result = await supabase.rpc('admin_deck_overview')
      if (!current || handleAuth(result.status)) return
      if (result.error) throw result.error
      overview.value = result.data as Overview
    } else if (route === '#decks') {
      const result = await supabase.rpc('admin_list_decks', {
        p_query: filter.p_query,
        p_status: filter.p_status || null,
        p_level_id: filter.p_level_id || null,
        p_topic_id: filter.p_topic_id || null,
        p_page: filter.page,
      })
      if (!current || filter !== request.value || route !== view.value || handleAuth(result.status)) return
      if (result.error) throw result.error
      list.value = result.data as DeckList
    } else {
      const result = await supabase.rpc('admin_deck_detail', { p_id: deckId.value })
      if (!current || handleAuth(result.status)) return
      if (result.status === 404 || (!result.error && !result.data?.deck)) {
        loadError.value = 'notFound'
        return
      }
      if (result.error) throw result.error
      detail.value = result.data as DeckDetail
      if (editor.value === 'edit' && conflicted.value) {
        populateEditor()
        deckMetaSaves.value++
      }
    }
  } catch {
    if (current) loadError.value = 'loadError'
  } finally {
    if (current) loading.value = false
  }
}, { immediate: true })

onUnmounted(() => { saveGeneration++ })

async function save({ data }: FormSubmitEvent<DeckForm>) {
  const creating = editor.value === 'create'
  if (!editor.value || saving.value || conflicted.value ||
    (creating ? !catalogs.value : loading.value || !!loadError.value || !deck.value)) return
  const generation = ++saveGeneration
  const version = editVersion
  const id = deck.value?.id
  const fields = {
    p_title: data.title,
    p_title_en: data.title_en,
    p_description: data.description,
    p_description_en: data.description_en,
    p_level_id: data.level_id,
    p_topic_id: data.topic_id || null,
  }
  saved.value = false
  saveError.value = ''
  imageError.value = ''
  saving.value = true
  try {
    const coverId = await uploadImage(cover.value)
    if (generation !== saveGeneration) return
    const payload = { ...fields, p_images: { cover_asset_id: coverId } }
    const result = await (creating
      ? supabase.rpc('admin_create_deck', payload)
      : supabase.rpc('admin_update_deck', { ...payload, p_id: id, p_expected_version: version }))
    if (generation !== saveGeneration || handleAuth(result.status)) return
    if (!creating && result.status === 409) {
      conflicted.value = true
      saveError.value = 'conflict'
    } else if (result.error?.message === 'Image is unavailable') {
      imageError.value = 'unavailableImage'
    } else if (result.error) {
      saveError.value = result.status === 400 ? 'invalid' : result.status === 404 ? 'notFound' : 'saveError'
    } else if (!creating) {
      editor.value = undefined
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
  <main id="main" class="admin-main" tabindex="-1">
    <OverviewScreen v-if="view === '#overview'" @create="openCreate">
      <template v-if="overview && !loading && !loadError">
        <dl class="stats" :aria-label="t('overviewTitle')">
          <div v-for="[key, icon] in metrics" :key="key" class="stat">
            <dt>{{ t('content.metrics.' + key) }} <span aria-hidden="true">{{ icon }}</span></dt>
            <dd>{{ overview[key] }}</dd>
          </div>
        </dl>
        <section class="panel" aria-labelledby="recent-title">
          <div class="actions section-head">
            <h2 id="recent-title">{{ t('content.recent') }}</h2>
            <UButton to="#decks" color="neutral" variant="outline" class="button-outline">
              {{ t('content.viewAll') }} <span aria-hidden="true">→</span>
            </UButton>
          </div>
          <DeckTable :rows="overview.recent" @auth-error="handleAuth" />
        </section>
      </template>
    </OverviewScreen>

    <template v-else-if="view === '#decks'">
      <header class="actions heading">
        <div>
          <h1 ref="listTitle" tabindex="-1">{{ t('content.official') }}</h1>
          <p>{{ t('content.listIntro') }}</p>
        </div>
        <UButton class="button-primary" @click="openCreate($event)">
          <span aria-hidden="true">＋</span>{{ t('content.create') }}
        </UButton>
      </header>
      <section class="panel" :aria-label="t('content.decks')">
        <form class="toolbar" role="search" @submit.prevent>
          <UInput type="search" class="deck-search" :model-value="request.p_query" :aria-label="t('content.search')"
            :ui="{ base: 'admin-input' }"
            :placeholder="t('content.searchHint')" @update:model-value="changeFilter('p_query', String($event ?? ''))" />
          <USelect class="admin-input" :model-value="request.p_status || 'all'" :aria-label="t('content.status')"
            :items="[{ value: 'all', label: t('content.allStatuses') },
              ...statuses.map(value => ({ value, label: t('content.statuses.' + value) }))]"
            @update:model-value="changeFilter('p_status', $event === 'all' ? '' : $event)" />
          <USelect class="admin-input" :model-value="request.p_level_id || 'all'" :aria-label="t('content.level_id')" :disabled="!catalogs"
            :items="[{ value: 'all', label: t('content.allLevels') },
              ...(catalogs?.levels ?? []).map(level => ({ value: level.id, label: level.name }))]"
            @update:model-value="changeFilter('p_level_id', $event === 'all' ? '' : $event)" />
          <USelect class="admin-input" :model-value="request.p_topic_id || 'all'" :aria-label="t('content.topic_id')" :disabled="!catalogs"
            :items="[{ value: 'all', label: t('content.allTopics') },
              ...(catalogs?.topics ?? []).map(topic => ({
                value: topic.id, label: locale === 'en' ? topic.name_en || topic.name : topic.name,
              }))]"
            @update:model-value="changeFilter('p_topic_id', $event === 'all' ? '' : $event)" />
        </form>
        <div v-if="loadError || catalogError" class="panel-feedback">
          <p role="alert">{{ t('content.loadError') }}</p>
          <UButton variant="ghost" @click="retryLoad">{{ t('retry') }}</UButton>
        </div>
        <p v-else-if="loading || !catalogs" class="panel-feedback" role="status">{{ t('content.loading') }}</p>
        <template v-else-if="list">
          <DeckTable :rows="list.rows" @auth-error="handleAuth" />
          <div class="actions table-footer">
            <p role="status">{{ t('content.results', { count: list.total }) }}</p>
            <div v-if="list.total > 25" class="flex flex-wrap gap-2">
              <UButton color="neutral" variant="outline" class="button-row" :disabled="request.page <= 1"
                @click="goToPage(request.page - 1)">{{ t('content.previous') }}</UButton>
              <UButton color="neutral" variant="outline" class="button-row" :disabled="request.page * 25 >= list.total"
                @click="goToPage(request.page + 1)">{{ t('content.next') }}</UButton>
            </div>
          </div>
        </template>
      </section>
    </template>

    <div v-else class="content">
      <a href="#decks" class="back-link"><span aria-hidden="true">←</span> {{ t('content.allDecks') }}</a>
      <CardManager v-if="deck" :key="deck.id" :deck-id="deck.id"
        :disabled="saving || loading || !!loadError || editor === 'edit'" :metadata-saves="deckMetaSaves"
        @auth-error="handleAuth" @deck-version="advanceDeckVersion" @deck-status="updateDeckStatus"
        @focus-fallback="detailTitle?.focus()">
        <template #summary="{ busy, statusBlocked, statusError, openPreview, changeStatus }">
          <header class="deck-heading">
            <h1 ref="detailTitle" tabindex="-1">{{ locale === 'en' ? deck.title_en || deck.title : deck.title }}</h1>
            <p class="deck-meta">
              {{ [level?.name, locale === 'en' ? topic?.name_en || topic?.name : topic?.name].filter(Boolean).join(' · ') }}
              <UBadge color="neutral" variant="soft" class="status-badge" :class="deck.status">
                {{ t('content.statuses.' + deck.status) }}
              </UBadge>
            </p>
          </header>
          <section class="deck-detail">
            <div v-if="deck.cover_asset_id || deckDescription" class="deck-summary">
              <AdminImage v-if="deck.cover_asset_id" :source="deck.cover_asset_id" :label="t('media.cover')" @auth-error="handleAuth" />
              <p v-if="deckDescription">{{ deckDescription }}</p>
            </div>
            <div class="actions">
              <UButton type="button" color="neutral" variant="soft" class="button-soft" :disabled="busy" @click="openPreview($event)">
                {{ t('cards.previewDeck') }}
              </UButton>
              <UButton type="button" color="neutral" variant="outline" class="button-outline" :disabled="busy" @click="openEdit($event)">
                {{ t('content.edit') }}
              </UButton>
              <UButton v-if="deck.status === 'draft'" type="button" class="button-primary" :disabled="statusBlocked"
                @click="openPreview($event, undefined, true)">{{ t('cards.publishDeckAction') }}</UButton>
              <ContentStatusMenu kind="deck" :status="deck.status" :disabled="statusBlocked" :error="statusError"
                :commit="changeStatus" @focus-fallback="detailTitle?.focus()" />
            </div>
          </section>
          <p v-if="saved && !loading && !loadError" role="status">{{ t('content.saved') }}</p>
        </template>
      </CardManager>
    </div>

    <div v-if="view !== '#decks' && (loading || loadError)" class="panel-feedback">
      <p v-if="loading" role="status">{{ t('content.loading') }}</p>
      <template v-else>
        <p role="alert">{{ t('content.' + loadError) }}</p>
        <UButton v-if="loadError !== 'notFound'" variant="ghost" @click="retryLoad">{{ t('retry') }}</UButton>
      </template>
    </div>
    <UModal :open="!!editor" :title="t(editor === 'edit' ? 'content.edit' : 'content.create')" :dismissible="!saving"
      :close="!saving && { 'aria-label': t('close') }" :content="{ onCloseAutoFocus: restoreEditorFocus }"
      :ui="{ overlay: 'admin-dialog-overlay' }"
      class="admin-dialog" @update:open="closeEditor">
      <template #body>
        <UForm v-if="editorCatalogs" :state="form" :schema="schema" novalidate @submit="save">
          <DeckFields v-model="form" v-model:cover="cover" :levels="editorCatalogs.levels" :topics="editorCatalogs.topics"
            :saved-cover="editor === 'edit' ? deck?.cover_asset_id : undefined"
            :disabled="saving || (editor === 'edit' && loading)" @auth-error="handleAuth" />
          <p v-if="imageError" class="form-error mb-3" role="alert">{{ t('media.' + imageError) }}</p>
          <p v-if="saveError" class="form-error mb-3" role="alert">{{ t('content.' + saveError) }}</p>
          <p v-if="editor === 'edit' && loadError" class="form-error mb-3" role="alert">{{ t('content.' + loadError) }}</p>
          <div class="admin-dialog-actions">
            <UButton v-if="conflicted" type="button" color="neutral" variant="outline" :loading="loading" @click="refresh++">
              {{ t('content.reload') }}
            </UButton>
            <UButton type="button" color="neutral" variant="outline" class="button-outline" :disabled="saving" @click="closeEditor(false)">
              {{ t('lifecycle.cancel') }}
            </UButton>
            <UButton type="submit" class="button-primary" :loading="saving"
              :disabled="saving || conflicted || (editor === 'edit' && (loading || !!loadError))">
              {{ t(editor === 'edit' ? 'content.save' : 'content.createDraft') }}
            </UButton>
          </div>
        </UForm>
        <template v-else>
          <p v-if="catalogError" role="alert">{{ t('content.loadError') }}</p>
          <p v-else role="status">{{ t('content.loading') }}</p>
          <div class="admin-dialog-actions">
            <UButton v-if="catalogError" type="button" variant="ghost" @click="catalogRefresh++">{{ t('retry') }}</UButton>
            <UButton type="button" color="neutral" variant="outline" class="button-outline" @click="closeEditor(false)">{{ t('lifecycle.cancel') }}</UButton>
          </div>
        </template>
      </template>
    </UModal>
  </main>
</template>

<style scoped src="./admin-content.css"></style>
