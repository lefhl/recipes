import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
export default defineConfig({
  base: './',
  plugins: [
    vue(),
    {
      name: 'precache',
      apply: 'build',
      closeBundle() {
        const files = readdirSync('dist', {
          recursive: true,
          withFileTypes: true,
        })
          .filter(
            (f) => f.isFile() && !f.name.endsWith('.mp4') && f.name !== 'sw.js',
          )
          .map((f) =>
            (f.parentPath + '/' + f.name)
              .replaceAll('\\', '/')
              .split('dist/')
              .pop(),
          )
          .sort()
        const worker = readFileSync('scripts/service-worker.js', 'utf8')
        const hash = createHash('sha256').update(worker)
        for (const path of files)
          hash.update(path).update(readFileSync('dist/' + path))
        writeFileSync(
          'dist/sw.js',
          'const revision="' +
            hash.digest('hex').slice(0, 16) +
            '", files=' +
            JSON.stringify(files) +
            ';\n' +
            worker,
        )
      },
    },
  ],
})
