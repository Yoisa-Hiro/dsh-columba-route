/**
 * 构建：把 data.json 注入 client.template.js，产出可分发的 client.js。
 *
 *   node scripts/build.mjs
 *
 * 产出后做一次语法检查（node --check），避免把坏包发给别人。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const templatePath = join(root, 'client.template.js')
const dataPath = join(root, 'data.json')
const outPath = join(root, 'client.js')

const template = readFileSync(templatePath, 'utf8')
const data = JSON.parse(readFileSync(dataPath, 'utf8'))

const json = JSON.stringify(data)
if (!template.includes('__DATA__')) throw new Error('模板里找不到 __DATA__ 占位')
const out = template.replace('__DATA__', () => json)

writeFileSync(outPath, out, 'utf8')

// node --check 只解析语法（client.js 不是 ESM，但能被当作脚本解析）
execFileSync(process.execPath, ['--check', outPath], { stdio: 'inherit' })

const kb = (n) => `${(n / 1024).toFixed(1)} KB`
console.log(`client.js  ${kb(Buffer.byteLength(out))}  商品 ${data.products.length} / 城市 ${data.cities.length}`)
