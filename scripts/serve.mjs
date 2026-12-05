import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const base = process.env.GAME_BASE || '/'
const port = Number(process.env.PORT || 3000)
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' }
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    if (!url.pathname.startsWith(base)) throw new Error('missing')
    const name = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html'
    const file = resolve(root, name)
    if (!file.startsWith(resolve(root) + sep) || !(await stat(file)).isFile()) throw new Error('missing')
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' })
    if (req.method === 'HEAD') res.end()
    else createReadStream(file).pipe(res)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('未找到页面')
  }
}).listen(port, '0.0.0.0', () => console.log(`修仙志已启动于端口 ${port}，路径 ${base}`))
