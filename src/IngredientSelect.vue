<script setup>
import { computed, ref, watch } from 'vue'
import { Carrot, ChevronDown, Search, X } from 'lucide-vue-next'

const selected = defineModel({ required: true })
const props = defineProps({
  ingredients: { type: Array, required: true },
  results: { type: Array, required: true },
})
const panel = ref()
const list = ref()
const search = ref('')
const aliases = {
  Картофель: 'картошка картофеля',
  Нут: 'турецкий горох нута нутом',
  Чечевица: 'чечевицы чечевицей чечевичные',
  Помидоры: 'томат томаты черри',
  Паста: 'макароны спагетти тальятелле лазанья',
  Гречка: 'гречневая крупа',
  Овсянка: 'овсяные хлопья геркулес',
  Кабачок: 'цуккини кабачки',
  'Соевая спаржа': 'фуджу',
  'Соевое мясо': 'соевый текстурат',
  'Растительный фарш': 'соевый фарш веганский фарш',
}
const normalize = (s) => s.toLowerCase().replaceAll('ё', 'е')
const options = computed(() => {
  const counts = new Map()
  for (const recipe of props.results) {
    for (const name of recipe.mainIngredients)
      counts.set(name, (counts.get(name) || 0) + 1)
  }
  const query = normalize(search.value.trim())
  return props.ingredients
    .filter(name => normalize(name + ' ' + (aliases[name] || '')).includes(query))
    .map(name => ({ name, count: counts.get(name) || 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru'))
})
watch(search, () => { list.value.scrollTop = 0 })
function toggle(name) {
  if (selected.value.includes(name)) {
    selected.value = selected.value.filter(item => item !== name)
  } else {
    selected.value = [...selected.value, name]
    search.value = ''
  }
  list.value.scrollTop = 0
}
function clearSearch(event) {
  if (!search.value) return
  event.preventDefault()
  search.value = ''
}
function open() {
  search.value = ''
  panel.value.showModal()
  list.value.scrollTop = 0
}
</script>

<template>
  <button class="filter-control ingredients-trigger" :class="{ selected: selected.length }"
    aria-haspopup="dialog" @click="open">
    <Carrot />Ингредиенты<b v-if="selected.length">{{ selected.length }}</b><ChevronDown v-else />
  </button>
  <dialog ref="panel" class="ingredients-panel" aria-labelledby="ingredients-heading"
    @click.self="panel.close()">
    <section>
      <button class="close" aria-label="Закрыть" @click="panel.close()"><X /></button>
      <h2 id="ingredients-heading">Ингредиенты</h2>
      <p>В блюде должны быть все выбранные продукты.</p>
      <div class="search-field ingredient-search">
        <Search />
        <input v-model="search" placeholder="Найти ингредиент" aria-label="Найти ингредиент"
          @keydown.esc="clearSearch" />
        <button v-if="search" aria-label="Очистить поиск" @click="search = ''"><X /></button>
      </div>
      <div class="ingredient-tags chosen" v-if="selected.length">
        <button v-for="name in selected" :key="name" @click="toggle(name)"
          :aria-label="'Убрать ' + name">{{ name }}<X /></button>
      </div>
      <div ref="list" class="ingredient-list" role="group" aria-label="Основные ингредиенты">
        <label v-for="{ name, count } in options" :key="name"
          :class="{ unavailable: !count && !selected.includes(name) }">
          <input type="checkbox" :checked="selected.includes(name)" :aria-label="name"
            :disabled="!count && !selected.includes(name)" @change="toggle(name)" />
          {{ name }}<small>{{ count }}</small>
        </label>
        <p v-if="!options.length">Такого ингредиента в списке нет.</p>
      </div>
      <div class="actions">
        <button @click="selected = []; search = ''">Сбросить</button>
        <button class="primary" @click="panel.close()">Показать · {{ results.length }}</button>
      </div>
    </section>
  </dialog>
</template>

<style scoped>
.ingredients-panel {
  width: min(94%, 570px);
}
.ingredients-panel section {
  display: flex;
  flex-direction: column;
  padding: 24px 26px;
  max-height: 86dvh;
}
h2 {
  font-size: 30px;
  margin: 0 0 6px;
}
p {
  font-size: 14px;
  color: var(--gray);
}
.ingredient-search {
  margin: 16px 0 12px;
  width: 100%;
  flex: none;
}
.chosen {
  margin-top: 0;
  overflow: auto;
  max-height: 14dvh;
  margin-bottom: 12px;
}
.ingredient-list {
  overflow-y: auto;
  overscroll-behavior: contain;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  column-gap: 14px;
  height: 38dvh;
  min-height: 54px;
  border-block: 1px solid var(--line);
}
.ingredient-list p {
  grid-column: 1/-1;
  padding: 16px 0;
}
label {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
  min-height: 46px;
  padding: 7px 6px;
  border-radius: 10px;
}
label:hover:not(.unavailable) {
  background: #eff2e8;
}
label.unavailable {
  color: #848983;
  cursor: default;
}
small {
  color: var(--gray);
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.actions {
  justify-content: space-between;
  margin: 18px 0 0;
}
@media (max-width: 540px) {
  .ingredients-panel {
    width: 100%;
    max-width: 100%;
    margin: auto 0 0;
    border-radius: 22px 22px 0 0;
  }
  .ingredients-panel section {
    padding: 20px 16px calc(16px + env(safe-area-inset-bottom));
  }
  .ingredient-list {
    grid-template-columns: 1fr;
    height: 44dvh;
  }
  input {
    font-size: 16px;
  }
}
@media (max-height: 490px) {
  .ingredients-panel section {
    display: block;
    padding-block: 12px;
  }
  h2, p {
    display: none;
  }
  .ingredient-search {
    width: calc(100% - 50px);
    margin-top: 0;
  }
}
</style>
