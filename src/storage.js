import { ref, watch } from 'vue'
import recipes from './recipes.json'
export const ready = ref(false)
export const warning = ref('')
export const online = ref(navigator.onLine)
for (const event of ['online', 'offline'])
  window.addEventListener(event, () => (online.value = navigator.onLine))
const root = new URL('.', location.href).href
const key = 'schepotka:' + root
const videoCache = key + ':video'
export const favorites = ref([])
export const downloaded = ref([])
export const pending = ref([])
export const path = (r) => './video/' + r.id + '.mp4?v=' + r.bytes
export const mb = (n) => (n / 1048576).toFixed(1).replace('.', ',') + ' МБ'
try {
  favorites.value = JSON.parse(localStorage.getItem(key) || '[]')
} catch {
  warning.value = 'Не удалось прочитать избранное'
}
watch(
  favorites,
  (list) => {
    try {
      localStorage.setItem(key, JSON.stringify(list))
    } catch {
      warning.value = 'Избранное доступно только до закрытия страницы'
    }
  },
  { deep: true },
)
export function toggle(list, id) {
  const i = list.indexOf(id)
  if (i < 0) list.push(id)
  else list.splice(i, 1)
}
export async function offlineInit() {
  try {
    const cache = await caches.open(videoCache)
    const saved = (await cache.keys()).map((req) => req.url)
    downloaded.value = recipes
      .filter((r) => r.bytes && saved.includes(new URL(path(r), root).href))
      .map((r) => r.id)
    if (import.meta.env.PROD) {
      await navigator.serviceWorker.register('./sw.js')
      await navigator.serviceWorker.ready
      ready.value = true
    }
  } catch {
    warning.value =
      'Браузер не смог включить офлайн-доступ. Проверьте настройки хранения данных.'
  }
}
export async function save(r) {
  if (pending.value.includes(r.id)) return
  pending.value.push(r.id)
  try {
    const cache = await caches.open(videoCache)
    if (downloaded.value.includes(r.id)) await cache.delete(path(r))
    else {
      const response = await fetch(path(r), { cache: 'no-store' })
      if (response.status !== 200) throw Error()
      const blob = await response.blob()
      if (blob.size !== r.bytes) throw Error()
      await cache.put(
        path(r),
        new Response(blob, { headers: { 'Content-Type': 'video/mp4' } }),
      )
    }
    toggle(downloaded.value, r.id)
    return true
  } catch {
    return false
  } finally {
    toggle(pending.value, r.id)
  }
}
export async function videoUrl(r) {
  try {
    const hit = await (await caches.open(videoCache)).match(path(r))
    if (hit) return URL.createObjectURL(await hit.blob())
  } catch {}
  return path(r)
}
