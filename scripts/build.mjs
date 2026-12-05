import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const target = join(root, 'dist')
const files = ['index.html', 'style.css', 'manifest.webmanifest']
for (const directory of ['assets', 'game']) {
  const children = await readdir(join(root, directory))
  files.push(...children.sort().map(name => directory + '/' + name))
}
await rm(target, { recursive: true, force: true })
await mkdir(join(target, 'assets'), { recursive: true })
await mkdir(join(target, 'game'), { recursive: true })
const hash = createHash('sha256')
for (const file of files) {
  hash.update(file)
  hash.update(await readFile(join(root, file)))
  await cp(join(root, file), join(target, file))
}
const worker = await readFile(join(root, 'sw.js'), 'utf8')
hash.update(worker)
await writeFile(join(target, 'sw.js'), worker.replace('__CACHE_VERSION__', hash.digest('hex').slice(0, 20)))
await writeFile(join(target, '.nojekyll'), '')
console.log('已生成 dist/ 静态站点。')
