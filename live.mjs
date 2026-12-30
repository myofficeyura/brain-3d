#!/usr/bin/env node
// Browsers do not let a page open .claude, .codex or .gemini in your home folder, so this helper reads the agents' logs for it.
// It answers only the page on this computer. It never changes a file and never sends anything out.
import {createServer} from 'node:http'
import {closeSync, openSync, readdirSync, readFileSync, readSync, statSync} from 'node:fs'
import {homedir} from 'node:os'
import {join, relative} from 'node:path'
import {exec} from 'node:child_process'

const HOST = '127.0.0.1:43829', SITE = 'http://' + HOST
const PAGE = ['index.html', 'anatomy.js', 'surface.js', 'regions.js', 'vault.js', 'agents.js', 'viewer.js']
const LOGS = [
 ['Claude Code', '.claude/projects', /\.jsonl$/],
 ['Codex', '.codex/sessions', /\.jsonl$/],
 ['Antigravity', '.gemini/antigravity/brain', /^transcript\.jsonl$/],
 ['Antigravity', '.gemini/antigravity-cli/brain', /^transcript\.jsonl$/]
]
const STEP = /"tool_use"|"item_completed"|_call"|"tool_calls"/

function* walk(dir, name, deep = 3) {
 let entries = []
 try {entries = readdirSync(dir, {withFileTypes: true})} catch {}
 for (const e of entries) {
  if (e.isDirectory()) {if (deep && e.name !== 'tool-results') yield* walk(join(dir, e.name), name, deep - 1)}
  else if (name.test(e.name)) yield join(dir, e.name)
 }
}
const sizeNow = path => {try {const s = statSync(path); return Date.now() - s.mtimeMs < 36e5 ? s.size : 0} catch {return 0}}

// New lines of the logs that changed in the last hour. Only lines with steps go to the page, not the rest of the chat.
let list = [], listed = 0
function news(seen) {
 if (Date.now() - listed > 15e3) {
  list = LOGS.flatMap(([agent, dir, name]) => [...walk(join(homedir(), dir), name)].filter(sizeNow).map(path => ({agent, path, key: relative(homedir(), path)})))
  listed = Date.now()
 }
 const out = []
 for (const {agent, path, key} of list) {
  const size = sizeNow(path), known = seen[key]
  const at = Math.max(known >= 0 && known <= size ? known : size - 4e5, size - 4e6, 0)
  if (at >= size) continue
  try {
   const bytes = Buffer.alloc(size - at), file = openSync(path, 'r')
   try {readSync(file, bytes, 0, bytes.length, at)} finally {closeSync(file)}
   const end = bytes.lastIndexOf(10) + 1
   if (end) out.push({key, agent, at: at + end, text: bytes.toString('utf8', 0, end).split('\n').filter(l => STEP.test(l)).join('\n')})
  } catch {}
 }
 return out
}

const server = createServer((req, res) => {
 const send = (data, type) => res.writeHead(200, {'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "frame-ancestors 'none'"}).end(data)
 const no = code => res.writeHead(code).end()
 // Other websites and other addresses get nothing.
 if (req.headers.host !== HOST) return no(403)
 if (req.method === 'POST' && req.url === '/logs') {
  if (req.headers.origin !== SITE) return no(403)
  let body = ''
  req.on('data', d => {body += d; if (body.length > 1e5) req.destroy()})
  req.on('end', () => {try {send(JSON.stringify(news(JSON.parse(body))), 'application/json')} catch {no(400)}})
  return
 }
 const name = req.url === '/' ? 'index.html' : req.url.slice(1)
 if (req.method !== 'GET' || !PAGE.includes(name)) return no(404)
 send(readFileSync(join(import.meta.dirname, name)), name.endsWith('.js') ? 'text/javascript' : 'text/html')
})
const open = () => {if (!process.argv.includes('--no-open')) exec(({win32: 'start "" ', darwin: 'open '}[process.platform] ?? 'xdg-open ') + SITE, () => {})}
server.on('error', e => {
 if (e.code !== 'EADDRINUSE') throw e
 console.log('Brain 3D is already running: ' + SITE); open()
})
server.listen(43829, '127.0.0.1', () => {console.log('Brain 3D is running: ' + SITE + '\nKeep this window open. Press Ctrl + C to stop.'); open()})
