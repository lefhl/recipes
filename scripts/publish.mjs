import { createServer } from 'node:http'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import {
  mkdtemp,
  rm,
  copyFile,
  mkdir,
  readdir,
  readFile,
  lstat,
} from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { root, media, recipes } from './check.mjs'

const run = promisify(execFile)
const repo = 'lefhl/recipes'
const endpoint = 'repos/' + repo
const api = async (...args) => {
  const { stdout } = await run('gh', [
    'api',
    '--hostname',
    'github.com',
    ...args,
  ])
  return stdout ? JSON.parse(stdout) : null
}
const get = async (path) => {
  try {
    return await api(path)
  } catch (e) {
    if (e.stderr?.includes('HTTP 404')) return null
    throw e
  }
}
const files = [
  '.github/workflows/pages.yml',
  '.gitignore',
  '.gitattributes',
  'index.html',
  'package.json',
  'package-lock.json',
  'src/App.vue',
  'src/IngredientSelect.vue',
  'src/ingredients.js',
  'src/style.css',
  'src/main.js',
  'src/storage.js',
  'src/recipes.json',
  'public/manifest.webmanifest',
  'public/logo.svg',
  'public/icon-192.png',
  'public/icon-512.png',
  'vite.config.js',
  'scripts/service-worker.js',
  'scripts/check.mjs',
  'scripts/ingredients.test.mjs',
  'scripts/publish.mjs',
  'scripts/publish.html',
  'Publish.cmd',
  'README.md',
  ...media,
]

async function publish(log) {
  log('Проверяю Git и вход в GitHub…')
  await run('git', ['--version'])
  const user = await api('user')
  if (user.login.toLowerCase() !== 'lefhl')
    throw Error('Войдите в GitHub CLI под именем lefhl.')
  let meta = await get(endpoint)
  if (!meta) {
    log('Создаю публичный репозиторий lefhl/recipes…')
    meta = await api(
      'user/repos',
      '-X',
      'POST',
      '-f',
      'name=recipes',
      '-F',
      'private=false',
      '-F',
      'auto_init=true',
    )
  }
  if (meta.private || meta.full_name.toLowerCase() !== repo)
    throw Error('Ожидается публичный lefhl/recipes.')
  const tmp = await mkdtemp(join(tmpdir(), 'schepotka-'))
  const git = (...args) =>
    run(
      'git',
      [
        '-c',
        'credential.helper=',
        '-c',
        'credential.helper=!gh auth git-credential',
        ...args,
      ],
      { cwd: tmp, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } },
    )
  try {
    log('Проверяю содержимое репозитория…')
    await git(
      'clone',
      '--depth',
      '1',
      'https://github.com/' + repo + '.git',
      '.',
    )
    const existing = (await readdir(tmp)).filter(
      (n) => !['.git', 'README.md', '.gitignore', 'LICENSE'].includes(n),
    )
    if (existing.length) {
      let own = false
      try {
        own =
          JSON.parse(await readFile(join(tmp, 'package.json'), 'utf8')).name ===
          'schepotka'
      } catch {}
      if (!own)
        throw Error('В репозитории есть другой проект. Отправка отменена.')
      throw Error(
        'Каталог уже загружен. Для обновления используйте git push в main.',
      )
    }
    if (meta.default_branch !== 'main') await git('switch', '-C', 'main')
    for (const name of files) {
      if (!(await lstat(join(root, name))).isFile())
        throw Error('Недопустимый файл ' + name)
      await mkdir(dirname(join(tmp, name)), { recursive: true })
      await copyFile(join(root, name), join(tmp, name))
    }
    await git('add', '--', ...files)
    await git(
      '-c',
      'user.name=lefhl',
      '-c',
      'user.email=' + user.id + '+lefhl@users.noreply.github.com',
      'commit',
      '-m',
      'Добавить книгу рецептов и автодеплой Pages',
    )
    log('Настраиваю GitHub Pages…')
    const pages = await get(endpoint + '/pages')
    if (pages?.build_type !== 'workflow')
      await api(
        endpoint + '/pages',
        '-X',
        pages ? 'PUT' : 'POST',
        '-f',
        'build_type=workflow',
      )
    log('Загружаю проект и видео. Не закрывайте окно до окончания отправки.')
    await git('push', 'origin', 'HEAD:refs/heads/main')
    if (meta.default_branch !== 'main')
      await api(endpoint, '-X', 'PATCH', '-f', 'default_branch=main')
    log('Проект отправлен. Следите за сборкой на вкладке Actions.')
  } finally {
    await rm(tmp, { recursive: true, force: true, maxRetries: 3 })
  }
}
let origin,
  busy = false
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  )
  if ('http://' + req.headers.host !== origin) {
    res.writeHead(403)
    return res.end()
  }
  if (req.method === 'GET' && req.url === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    return res.end(
      (await readFile(join(root, 'scripts/publish.html'), 'utf8'))
        .replace('COUNT', recipes.length)
        .replace('VIDEOS', recipes.filter((r) => r.bytes).length),
    )
  }
  if (
    req.method !== 'POST' ||
    req.url !== '/publish' ||
    req.headers.origin !== origin ||
    req.headers['x-publish'] !== 'recipes' ||
    busy
  ) {
    res.writeHead(403)
    return res.end()
  }
  busy = true
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  const log = (line) => res.write(line + '\n')
  try {
    await publish(log)
  } catch (e) {
    console.error(e.message)
    log(
      'Остановка. ' +
        (e.code === 'ENOENT'
          ? 'Не найден ' + e.path + '. Проверьте установку Git и GitHub CLI.'
          : e.code
            ? 'Проверьте доступ через gh auth status и права workflow. Подробности в окне запуска.'
            : e.message),
    )
  } finally {
    busy = false
    res.end()
  }
})
server.listen(0, '127.0.0.1', () => {
  origin = 'http://127.0.0.1:' + server.address().port
  console.log(origin)
  const open =
    process.platform === 'win32'
      ? 'explorer.exe'
      : process.platform === 'darwin'
        ? 'open'
        : 'xdg-open'
  spawn(open, [origin], { stdio: 'ignore' }).on('error', () =>
    console.log('Откройте адрес в браузере.'),
  )
})
