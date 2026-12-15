import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indexRecipes, normalize, searchTerms } from '../src/ingredients.js'

test('Дополняет ручные метки составом и не дублирует ингредиенты', () => {
  const [, soup] = indexRecipes([
    { mainIngredients: ['Эноки', 'Мисо'], ingredients: [] },
    { mainIngredients: ['Грибы', 'Нут'], ingredients: ['Эноки — 1 упаковка', 'Паста мисо', 'Нут и эноки'] },
  ])
  assert.deepEqual(soup.mainIngredients, ['Грибы', 'Нут', 'Эноки', 'Мисо'])
  for (const query of ['ЭНОКИ', 'еноки', 'enoki', 'грибы эноки']) {
    assert.ok(searchTerms('Эноки').includes(normalize(query)))
  }
})

test('Различает составные названия и пропускает заголовки', () => {
  const [, sauce] = indexRecipes([
    { mainIngredients: ['Паста', 'Сыр', 'Молоко', 'Кокосовое молоко', 'Тунец'], ingredients: [] },
    { mainIngredients: [], ingredients: ['Для пасты:', 'Томатная паста', 'Кокосовое молоко', 'Веганский тунец', 'Соус соевый'] },
  ])
  assert.deepEqual(sauce.mainIngredients, ['Томатная паста', 'Кокосовое молоко', 'Соевый соус'])
})
