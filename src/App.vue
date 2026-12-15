<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import {
  BookOpen,
  Sparkles,
  Heart,
  Download,
  Shuffle,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  Salad,
  Soup,
  CookingPot,
  ChefHat,
  Croissant,
  CakeSlice,
  Coffee,
  Sandwich,
  Milk,
  Leaf,
  Lightbulb,
  ChevronRight,
  ChevronLeft,
  Play,
  X,
  WifiOff,
  ExternalLink,
  Check,
  LoaderCircle,
  ArrowDownToLine,
  Link2,
  Users,
  Clock3,
  FileText,
  Film,
  NotebookText,
} from 'lucide-vue-next'
import catalog from './recipes.json'
import { normalize, indexRecipes } from './ingredients.js'
import IngredientSelect from './IngredientSelect.vue'
import {
  favorites,
  downloaded,
  pending,
  toggle,
  save,
  videoUrl,
  offlineInit,
  ready,
  online,
  warning,
  mb,
} from './storage'
const tabs = [
  ['Каталог', BookOpen],
  ['Избранное', Heart],
  ['Загрузки', Download],
]
const categories = {
  Все: LayoutGrid,
  Завтраки: Croissant,
  Супы: Soup,
  Горячее: CookingPot,
  Салаты: Salad,
  Закуски: Sandwich,
  Десерты: CakeSlice,
  Напитки: Coffee,
  Соусы: Milk,
  Заготовки: Leaf,
  Советы: Lightbulb,
}
const formats = [
  'Все форматы',
  'С видео',
  'С фото',
  'Без видео',
  'Из интернета',
  'С пошаговым описанием',
]
const dietLabels = {
  nonVegan: { badge: 'Невеганский', title: 'Невеганский рецепт' },
  optional: { badge: 'На выбор', title: 'Есть растительный вариант' },
  check: { badge: 'Проверить', title: 'Проверьте состав' },
}
const tab = ref(0),
  query = ref(''),
  selectedIngredients = ref([]),
  category = ref('Все'),
  format = ref(0),
  diet = ref(''),
  onlyNew = ref(false),
  abc = ref(false)
const filterCount = computed(
  () => Number(!!format.value) + Number(!!diet.value) + Number(onlyNew.value) + Number(abc.value),
)
const rail = ref(),
  left = ref(false),
  right = ref(false),
  filters = ref(),
  detail = ref(),
  recipe = ref(),
  checked = ref([]),
  media = ref(''),
  message = ref('')
const recipes = indexRecipes(catalog)
const index = recipes.map((r) =>
  normalize(
    [
      r.title, r.category, r.sourceAuthor, r.isNew ? 'Новое' : '',
      ...r.mainIngredients, ...r.ingredients, ...r.steps, r.note,
    ].join(' '),
  ),
)
const ingredients = [...new Set(recipes.flatMap(r => r.mainIngredients))]
const filtered = computed(() => {
  const words = normalize(query.value).trim().split(/\s+/)
  const results = recipes.filter((r, i) => {
    if (onlyNew.value && !r.isNew) return false
    if (tab.value === 1 && !favorites.value.includes(r.id)) return false
    if (tab.value === 2 && !downloaded.value.includes(r.id)) return false
    if (category.value !== 'Все' && r.category !== category.value) return false
    if (!selectedIngredients.value.every(name => r.mainIngredients.includes(name))) return false
    if (diet.value === 'hide') {
      if (r.diet?.kind === 'nonVegan') return false
    } else if (diet.value && r.diet?.kind !== diet.value) return false
    const hasPhoto = r.photos.length || (!r.bytes && r.sourceAuthor && r.cover)
    const formatsAvailable = [
      true,
      r.bytes,
      hasPhoto,
      !r.bytes && !r.link,
      r.sourceAuthor,
      r.steps.length,
    ]
    if (!formatsAvailable[format.value]) return false
    return words.every((w) => index[i].includes(w))
  })
  return abc.value
    ? results.sort((a, b) => a.title.localeCompare(b.title, 'ru'))
    : results
})
function resetFilters() {
  selectedIngredients.value = []
  format.value = 0
  diet.value = ''
  onlyNew.value = false
  abc.value = false
}
function reset(t = tab.value) {
  tab.value = t
  message.value = ''
  query.value = ''
  category.value = 'Все'
  resetFilters()
  rail.value.scrollLeft = 0
  window.scrollTo({ top: 0 })
}
function measure() {
  const el = rail.value
  left.value = el.scrollLeft > 1
  right.value = el.scrollWidth - el.scrollLeft > el.clientWidth + 2
}
function select(e, name) {
  if (name === 'Все') onlyNew.value = false
  category.value = name
  e.currentTarget.scrollIntoView({
    inline: 'nearest',
    block: 'nearest',
    behavior: 'smooth',
  })
}
const cover = (r) =>
  r.cover
    ? './covers/' + r.cover + '.webp'
    : r.photos.length
      ? photo(r.photos[0])
      : ''
const photo = (id) => './photos/' + id + '.webp'
const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
const plurals = new Intl.PluralRules('ru')
function timesCooked(count) {
  return `Готовили ${count} ${plurals.select(count) === 'few' ? 'раза' : 'раз'}`
}
const saved = (r) => downloaded.value.includes(r.id)
const favorite = (r) => favorites.value.includes(r.id)
const heading = computed(
  () => ['Все рецепты', 'Избранное', 'Загрузки'][tab.value],
)
const size = computed(() =>
  mb(recipes.reduce((sum, r) => sum + (saved(r) ? r.bytes : 0), 0)),
)
let timer
function notify(msg) {
  clearTimeout(timer)
  message.value = msg
  timer = setTimeout(() => (message.value = ''), 3200)
}
async function download(r) {
  const success = await save(r)
  notify(
    !success
      ? 'Не удалось сохранить видео. Проверьте сеть и свободное место.'
      : saved(r)
        ? 'Видео доступно офлайн'
        : 'Загрузка удалена',
  )
}
function open(r) {
  history.pushState({ recipe: r.id }, '', '#recipe-' + r.id)
  display(r)
}
function close() {
  if (history.state?.recipe) history.back()
  else {
    history.replaceState(null, '', location.pathname)
    display()
  }
}
function display(r) {
  recipe.value = r
  checked.value = []
  if (r) {
    if (!detail.value.open) detail.value.showModal()
    detail.value.scrollTop = 0
  } else detail.value.close()
  document.body.style.overflow = r ? 'hidden' : ''
}
watch(
  [recipe, () => recipe.value && saved(recipe.value)],
  async ([r], old, onCleanup) => {
    media.value = ''
    if (!r?.bytes) return
    let active = true,
      url
    onCleanup(() => {
      active = false
      if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
    })
    url = await videoUrl(r)
    if (active) media.value = url
    else if (url.startsWith('blob:')) URL.revokeObjectURL(url)
  },
)
function route() {
  display(recipes.find((r) => location.hash === '#recipe-' + r.id))
}
function random() {
  const list = filtered.value.filter(
    (r) =>
      !r.link &&
      r.category !== 'Советы' &&
      (online.value || r.steps.length || saved(r)),
  )
  if (list.length) open(list[Math.floor(Math.random() * list.length)])
  else notify('Подходящих рецептов нет. Попробуйте изменить фильтры.')
}
function exportText(r) {
  const text = [
    r.title,
    ...(r.diet ? [dietLabels[r.diet.kind].title, r.diet.reason] : []),
    r.ingredients.length ? '\nИнгредиенты' : '',
    ...r.ingredients,
    r.steps.length ? '\nПриготовление' : '',
    ...r.steps.map((s, i) => i + 1 + '. ' + s),
    '\n' + r.note,
    ...(r.sourceAuthor ? ['Источник · ' + r.sourceAuthor] : []),
    ...r.urls,
  ].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }),
  )
  a.download = r.title + '.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
onMounted(() => {
  offlineInit()
  route()
  window.addEventListener('popstate', route)
  new ResizeObserver(measure).observe(rail.value)
  document.fonts.ready.then(measure)
})
</script>

<template>
  <header>
    <div class="wrap bar">
      <button class="brand" @click="reset(0)">
        <img src="/logo.svg" alt="" />Щепотка
      </button>
      <nav>
        <button
          v-for="([label, icon], i) in tabs"
          :key="label"
          :class="{ active: i === tab }"
          @click="reset(i)"
        >
          <component :is="icon" />{{ label }}
        </button>
      </nav>
      <button class="random" @click="random">
        <Shuffle />Случайный рецепт
      </button>
    </div>
  </header>
  <main class="wrap">
    <aside v-if="message && !recipe" class="info" style="color: var(--ink)">
      {{ message }}
    </aside>
    <p v-if="!online || warning" role="status">
      <WifiOff />{{
        warning || 'Вы офлайн. Для просмотра видео откройте «Загрузки».'
      }}
    </p>
    <section class="top">
      <h1>
        {{ heading }} <span>{{ filtered.length }}</span>
      </h1>
      <div class="tools">
        <label class="search search-field catalog-search"
          ><Search /><input
            v-model="query"
            placeholder="Поиск по рецептам"
            aria-label="Поиск" /><button
            v-if="query"
            aria-label="Очистить"
            @click="query = ''"
          >
            <X /></button
        ></label>
        <IngredientSelect
          v-model="selectedIngredients"
          :ingredients="ingredients"
          :results="filtered"
        />
        <button
          class="filter filter-control more-filters"
          :class="{ selected: filterCount }"
          aria-label="Фильтры"
          @click="filters.showModal()"
        >
          <SlidersHorizontal /><span>Фильтры</span
          ><b v-if="filterCount">{{ filterCount }}</b>
        </button>
      </div>
    </section>
    <div v-if="selectedIngredients.length" class="ingredient-tags">
      <button v-for="name in selectedIngredients" :key="name" :aria-label="'Убрать ' + name"
        @click="selectedIngredients = selectedIngredients.filter(item => item !== name)">
        {{ name }}<X />
      </button>
      <button v-if="selectedIngredients.length > 1" class="clear-tags" @click="selectedIngredients = []">
        Очистить
      </button>
    </div>
    <div class="categories">
      <button
        v-if="left"
        class="shift back"
        aria-label="Предыдущие категории"
        @click="rail.scrollBy({ left: -360, behavior: 'smooth' })"
      >
        <ChevronLeft />
      </button>
      <div ref="rail" class="rail" @scroll="measure">
        <template v-for="(icon, name) in categories" :key="name">
          <button
            :class="{ selected: category === name && (name !== 'Все' || !onlyNew) }"
            @click="select($event, name)"
          >
            <component :is="icon" />{{ name }}
          </button>
          <button
            v-if="name === 'Все'"
            class="new-filter"
            :class="{ selected: onlyNew }"
            :aria-pressed="onlyNew"
            @click="onlyNew = !onlyNew"
          >
            <Sparkles />Новое
          </button>
        </template>
      </div>
      <button
        v-if="right"
        class="shift"
        aria-label="Ещё категории"
        @click="rail.scrollBy({ left: 360, behavior: 'smooth' })"
      >
        <ChevronRight />
      </button>
    </div>
    <div v-if="tab === 2" class="info">
      <strong>{{
        ready ? 'Тексты и фото доступны офлайн' : 'Подготовка офлайн-каталога…'
      }}</strong>
      <p>
        Видео на этом устройстве занимают {{ size }}. Чтобы сохранить ролик,
        откройте рецепт и нажмите «Скачать видео».
      </p>
      <details>
        <summary>Как установить на телефон</summary>
        <p>
          Откройте сайт в браузере телефона. В Safari нажмите «Поделиться» → «На
          экран Домой». В Chrome откройте меню → «Установить приложение» или
          «Добавить на главный экран». Откройте приложение с интернетом и
          дождитесь готовности каталога. Загрузки и избранное хранятся только в
          этом браузере. Очистка данных сайта удалит их.
        </p>
      </details>
    </div>
    <section class="grid">
      <article v-for="r in filtered" :key="r.id" :class="{ paper: !cover(r) }">
        <div class="picture">
          <img v-if="cover(r)" :src="cover(r)" alt="" loading="lazy" />
          <component v-else :is="categories[r.category]" class="drawing" />
          <span v-if="r.diet" class="diet-badge" :data-kind="r.diet.kind">
            {{ dietLabels[r.diet.kind].badge }}
          </span>
          <span v-if="r.bytes" class="stamp"
            ><Play fill="currentColor" />{{ clock(r.seconds) }}</span
          >
          <span v-if="saved(r)" class="stamp saved"><Check />Офлайн</span>
          <button
            class="heart"
            :class="{ liked: favorite(r) }"
            :aria-pressed="favorite(r)"
            :aria-label="favorite(r) ? 'Убрать из избранного' : 'В избранное'"
            @click="toggle(favorites, r.id)"
          >
            <Heart :fill="favorite(r) ? 'currentColor' : 'none'" />
          </button>
        </div>
        <h2>
          <button @click="open(r)">
            <span v-if="r.isNew" class="new-badge">Новое</span>{{ r.title }}
          </button>
        </h2>
        <div class="meta">
          <component :is="categories[r.category]" />{{ r.category
          }}<i /><template v-if="r.link"><Link2 />Ссылка</template
          ><template v-else-if="r.detail"
            ><component :is="/мин|дн/.test(r.detail) ? Clock3 : Users" />{{
              r.detail
            }}</template
          ><template v-else-if="r.ingredients.length"
            ><NotebookText />{{
              r.ingredients.filter((s) => !s.endsWith(':')).length
            }}
            ингред.</template
          ><template v-else-if="r.bytes"><Film />Видео</template
          ><template v-else><FileText />Запись</template>
          <span v-if="r.cookCount" class="cook-count">
            <ChefHat />{{ timesCooked(r.cookCount) }}
          </span>
        </div>
      </article>
    </section>
    <section v-if="!filtered.length" class="empty">
      <component :is="tabs[tab][1]" />
      <h2>
        {{
          query || selectedIngredients.length || format || diet || onlyNew || category !== 'Все'
            ? 'Ничего не найдено'
            : tab === 1
              ? 'Пока нет избранных рецептов'
              : 'Пока нет загруженных видео'
        }}
      </h2>
      <p v-if="tab === 1 && !favorites.length">
        Нажмите на сердечко на карточке любимого блюда.
      </p>
      <button class="primary" @click="reset(0)">Все рецепты</button>
    </section>
  </main>
  <dialog ref="filters" class="options" @click.self="filters.close()">
    <section>
      <button class="close" aria-label="Закрыть" @click="filters.close()">
        <X />
      </button>
      <h2>Фильтры</h2>
      <label><input type="checkbox" v-model="onlyNew" />Только новое</label>
      <label class="diet-filter">
        Состав
        <select v-model="diet">
          <option value="">Любой</option>
          <option value="nonVegan">Только невеганские</option>
          <option value="hide">Скрыть невеганские</option>
          <option value="optional">Есть замена или выбор</option>
          <option value="check">Проверить состав</option>
        </select>
      </label>
      <label v-for="(name, i) in formats" :key="name"
        ><input type="radio" v-model="format" :value="i" />{{ name }}</label
      >
      <label><input type="checkbox" v-model="abc" />По алфавиту</label>
      <div class="actions">
        <button @click="resetFilters">Сбросить</button>
        <button class="primary" @click="filters.close()">
          Показать · {{ filtered.length }}
        </button>
      </div>
    </section>
  </dialog>
  <dialog
    class="detail"
    ref="detail"
    @cancel.prevent="close"
    @click.self="close"
  >
    <section v-if="recipe" :key="recipe.id">
      <div class="dialogbar">
        <button @click="close"><ChevronLeft />Назад</button
        ><button class="close" aria-label="Закрыть рецепт" @click="close">
          <X />
        </button>
      </div>
      <div class="content">
        <div class="meta">
          <span v-if="recipe.isNew" class="new-badge">Новое</span>
          <component :is="categories[recipe.category]" />{{ recipe.category }}
          <template v-if="recipe.detail"><i />{{ recipe.detail }}</template>
          <span v-if="recipe.cookCount" class="cook-count">
            <ChefHat />{{ timesCooked(recipe.cookCount) }}
          </span>
        </div>
        <h2>{{ recipe.title }}</h2>
        <div v-if="recipe.diet" class="diet-info" :data-kind="recipe.diet.kind">
          <strong>{{ dietLabels[recipe.diet.kind].title }}</strong>
          <p>{{ recipe.diet.reason }}</p>
        </div>
        <div class="actions">
          <button
            :class="{ liked: favorite(recipe) }"
            @click="toggle(favorites, recipe.id)"
          >
            <Heart :fill="favorite(recipe) ? 'currentColor' : 'none'" />{{
              favorite(recipe) ? 'В избранном' : 'В избранное'
            }}
          </button>
          <button v-if="!recipe.link" @click="exportText(recipe)">
            <FileText />Скачать TXT
          </button>
          <button
            class="primary"
            v-if="recipe.bytes"
            :disabled="pending.includes(recipe.id)"
            @click="download(recipe)"
          >
            <LoaderCircle
              v-if="pending.includes(recipe.id)"
              class="spin"
            /><ArrowDownToLine v-else />{{
              saved(recipe) ? 'Удалить видео с устройства' : 'Скачать видео'
            }}
            · {{ mb(recipe.bytes) }}
          </button>
        </div>
        <small v-if="recipe.silent">Видео без звука</small>
        <video
          v-if="recipe.bytes && media && (online || saved(recipe))"
          :src="media"
          :poster="cover(recipe)"
          controls
          playsinline
          preload="none"
        ></video>
        <p v-else-if="recipe.bytes && !online && !saved(recipe)">
          Видео не скачано. Подключитесь к интернету для просмотра.
        </p>
        <img
          class="illustration"
          v-else-if="recipe.illustration && !recipe.bytes"
          :src="cover(recipe)"
          alt=""
        />
        <small v-if="recipe.illustration">Обложка создана с помощью ИИ</small>
        <a
          v-if="recipe.sourceAuthor && recipe.cover && !recipe.bytes"
          :href="cover(recipe)"
          target="_blank"
          rel="noopener"
        >
          <img
            class="source-photo"
            :src="cover(recipe)"
            :alt="recipe.title"
          />
        </a>
        <small v-if="recipe.sourceAuthor">Источник · {{ recipe.sourceAuthor }}</small>
        <template v-if="recipe.ingredients.length">
          <h3>Ингредиенты</h3>
          <template v-for="(item, j) in recipe.ingredients" :key="j">
            <strong v-if="item.endsWith(':')" class="section">{{
              item
            }}</strong>
            <label v-else class="item"
              ><input type="checkbox" v-model="checked" :value="j" /><span>{{
                item
              }}</span></label
            >
          </template>
        </template>
        <template v-if="recipe.steps.length">
          <h3>Приготовление</h3>
          <ol>
            <li v-for="(step, i) in recipe.steps" :key="i">
              <b>{{ i + 1 }}</b
              ><span>{{ step }}</span>
            </li>
          </ol>
        </template>
        <p v-else-if="recipe.bytes && !recipe.note">
          Приготовление показано в видео.
        </p>
        <p v-if="recipe.note" class="note">{{ recipe.note }}</p>
        <p v-if="recipe.link">
          В архиве сохранена ссылка. Для просмотра рецепта нужен интернет.
        </p>
        <div v-if="recipe.photos.length">
          <h3>Фото из архива</h3>
          <a
            v-for="id in recipe.photos"
            :key="id"
            :href="photo(id)"
            target="_blank"
            rel="noopener"
            ><img
              class="original"
              :src="photo(id)"
              alt="Открыть фото полностью"
          /></a>
        </div>
        <a
          class="source"
          v-for="url in recipe.urls"
          :key="url"
          :href="url"
          rel="noreferrer"
          target="_blank"
          ><ExternalLink />{{ recipe.link ? 'Открыть рецепт' : 'Источник' }} ·
          {{ url.split('/')[2] }}</a
        >
      </div>
      <aside v-if="message">{{ message }}</aside>
    </section>
  </dialog>
</template>
