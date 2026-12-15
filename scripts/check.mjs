import { readFileSync, statSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { join } from 'node:path'
export const root = join(import.meta.dirname, '..')
export const recipes = JSON.parse(
  readFileSync(join(root, 'src/recipes.json'), 'utf8'),
)
export const media = new Set(['media/checksums.json'])
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
const checksums = JSON.parse(readFileSync(join(root, 'media/checksums.json'), 'utf8'))
const hash = data => createHash('sha256').update(data).digest('hex')
function assembleVideo(id) {
  const parts = [1, 2].map(n => 'media/' + id + '.mp4.' + n)
  const bytes = Buffer.concat(parts.map(file => readFileSync(join(root, file))))
  assert.equal(hash(bytes), checksums[id], 'Не совпала контрольная сумма видео ' + id)
  const dir = join(root, 'public', 'video')
  mkdirSync(dir, {recursive: true})
  const video = join(dir, id + '.mp4')
  if (!existsSync(video)) writeFileSync(video, bytes)
  else assert.equal(hash(readFileSync(video)), checksums[id], 'Проверьте локальную копию ' + video)
  for (const part of parts) media.add(part)
}
function asset(subdir, id, ext, bytes) {
  assert(Number.isSafeInteger(id) && id > 0)
  const name = 'public/' + subdir + '/' + id + '.' + ext
  const size = statSync(join(root, name)).size
  assert(size > 0 && (!bytes || size === bytes), name)
  media.add(name)
}
const ids = new Set()
for (const r of recipes) {
  assert(
    Number.isSafeInteger(r.id) &&
      r.id > 0 &&
      !ids.has(r.id) &&
      r.title &&
      r.category,
  )
  ids.add(r.id)
  if (r.cookCount !== undefined) {
    assert(Number.isSafeInteger(r.cookCount) && r.cookCount >= 0, 'Проверьте cookCount в рецепте «' + r.title + '»')
  }
  assert(Array.isArray(r.mainIngredients), r.title)
  assert(r.mainIngredients.length || r.category === 'Советы', r.title)
  assert(r.mainIngredients.every(s => typeof s === 'string' && s && s === s.trim()), r.title)
  assert.equal(new Set(r.mainIngredients).size, r.mainIngredients.length, r.title)
  if (r.diet) {
    assert(['nonVegan', 'optional', 'check'].includes(r.diet.kind), r.title)
    assert(typeof r.diet.reason === 'string' && r.diet.reason.trim(), r.title)
  }
  for (const list of [r.photos, r.ingredients, r.urls, r.steps])
    assert(Array.isArray(list))
  for (const url of r.urls)
    assert(['https:', 'http:'].includes(new URL(url).protocol))
  if (r.link) assert(r.urls.length)
  if (r.cover) asset('covers', r.cover, 'webp')
  for (const id of r.photos) asset('photos', id, 'webp')
  if (r.bytes && checksums[r.id]) {
    assembleVideo(r.id)
    assert.equal(statSync(join(root, 'public/video/' + r.id + '.mp4')).size, r.bytes)
  } else if (r.bytes) asset('video', r.id, 'mp4', r.bytes)
}
console.log('Карточек ' + ids.size + ', файлов с материалами ' + media.size)
