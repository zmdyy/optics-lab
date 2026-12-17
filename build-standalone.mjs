/*
 * 把 dist/ 构建产物合并成一个可离线使用的单文件 HTML。
 *
 *  - 内联入口脚本 main.[hash].js（放在 </body> 前执行，等价于原来的 defer）
 *  - 内联界面图标、元件库图片、MathQuill 字体（仅内联 woff2，其余格式给空占位）
 *  - 内联 zh-CN / zh-TW / en 语言包，注入 window.__INLINE_LOCALES__，
 *    main.js 检测到它时直接使用内联资源，不再 XHR 请求 ../locales
 *  - 弹窗帮助图片（../img/xxx）通过 window.__LAB_IMG__ 映射成 data URI
 *  - favicon / apple-touch-icon 内联，移除 manifest 外链
 *
 * 用法（先在 ray-optics 目录执行 npm run build-app 更新 dist/）：
 *   node build-standalone.mjs [输出路径]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(root, 'dist')
const htmlPath = path.join(dist, 'simulator', 'index.html')
let html = fs.readFileSync(htmlPath, 'utf8')

const scriptMatch = html.match(/<script[^>]*src="[^"]*?(main\.[0-9a-f]+\.js)"[^>]*><\/script>/)
if (!scriptMatch) throw new Error('cannot find main bundle script tag in ' + htmlPath)
const scriptTag = scriptMatch[0]
const bundleName = scriptMatch[1]
let bundle = fs.readFileSync(path.join(dist, 'simulator', bundleName), 'utf8')

const MIME = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject'
}

function imgDataUri(file) {
  const full = path.join(dist, 'img', file)
  if (!fs.existsSync(full)) throw new Error('missing image asset: ' + full)
  const ext = path.extname(file).toLowerCase()
  const mime = MIME[ext] || 'application/octet-stream'
  return `data:${mime};base64,${fs.readFileSync(full).toString('base64')}`
}

// 1) webpack 资源引用：xxx.p+"img/Name.ext"  →  内联 data URI
//    （注意保留 publicPath 变量名之外的形式，只替换整个 `n.p+"img/..."` 表达式）
const usedFiles = new Set()
const assetRe = /([A-Za-z_$][\w$]*)\.p\+"img\/([A-Za-z0-9_.-]+)"/g
let m
while ((m = assetRe.exec(bundle))) usedFiles.add(m[2])

// 字体只内联 woff2（现代浏览器首选），其它字体格式给空 data URI 占位，
// 避免重复内联 4MB 的 eot/svg/ttf/woff。
const EMPTY_FONT = 'data:font/woff2;base64,'
function assetDataUri(file) {
  if (/^Symbola\.(eot|svg|ttf|woff)$/i.test(file)) return EMPTY_FONT
  return imgDataUri(file)
}

bundle = bundle.replace(/([A-Za-z_$][\w$]*)\.p\+"img\/([A-Za-z0-9_.-]+)"/g, (full, varName, file) => JSON.stringify(assetDataUri(file)))
// MathQuill 自带的 Symbola.otf 备选字体（MathQuill css 里的 @font-face）：同样用占位，
// 实际渲染走上面已内联的 woff2。
bundle = bundle.replace(/([A-Za-z_$][\w$]*)\.p\+"mathquill\/build\/font\/Symbola\.otf"/g, () => JSON.stringify(EMPTY_FONT))

// 2) 运行时拼接的图片路径（弹窗帮助图 ../img/${name} 与 FFD 说明图）
const imgMap = {}
for (const f of usedFiles) {
  if (/^Symbola\./i.test(f)) continue
  imgMap[f] = imgDataUri(f)
}
imgMap['FFD_BFD.svg'] = imgDataUri('FFD_BFD.svg')

bundle = bundle.replace(/\.\.\/img\/\$\{([^}]+)\}/g, (full, expr) => `\${(window.__LAB_IMG__&&window.__LAB_IMG__[${expr}])||""}`)
bundle = bundle.replace(/"\.\.\/img\/FFD_BFD\.svg"/g, JSON.stringify(imgMap['FFD_BFD.svg']))
if (bundle.includes('../img/')) throw new Error('unresolved ../img/ reference remains in bundle')

// 3) 去掉 webpack 的 auto publicPath 运行时：内联脚本没有 src，file:// 下这段
//    会抛 "Automatic publicPath is not supported in this browser"。资源已全部内联，
//    不再需要 publicPath（i.p 保持 undefined 即可）。
const pubPathRe = /\(\(\)=>\{var [A-Za-z_$][\w$]*;[A-Za-z_$][\w$]*\.g\.importScripts[\s\S]*?\.p=[A-Za-z_$][\w$]*(?:\+["'][^"']*["'])?\}\)\(\)(;?)/g
bundle = bundle.replace(pubPathRe, (full, semi) => 'void 0' + semi)
if (bundle.includes('Automatic publicPath is not supported')) throw new Error('failed to patch webpack publicPath runtime')

// 4) 内联语言包（应用只用 main / simulator 两个 namespace）
const LANGS = ['zh-CN', 'zh-TW', 'en']
const locales = {}
for (const lang of LANGS) {
  const dir = path.join(dist, 'locales', lang)
  locales[lang] = {
    main: JSON.parse(fs.readFileSync(path.join(dir, 'main.json'), 'utf8')),
    simulator: JSON.parse(fs.readFileSync(path.join(dir, 'simulator.json'), 'utf8'))
  }
}
const safeJson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c')

const bootstrap =
  `<script>window.__INLINE_LOCALES__=${safeJson(locales)};` +
  `window.__LAB_IMG__=${safeJson(imgMap)};` +
  `if(window.__INLINE_LOCALES__&&window.lang&&!window.__INLINE_LOCALES__[window.lang]){window.lang='en';}</script>`

// 4) 组装单文件 HTML
// 注意：一律用函数形式做替换，避免 bundle/locale 文本里的 $&、$$、$1 等被
// String.replace 当成替换模式解释而破坏脚本。
html = html.replace(scriptTag, () => '')
html = html.replace(/<link rel="manifest"[^>]*>/g, () => '')
const iconUri = imgDataUri('icon.png')
html = html.replace(/\.\.\/img\/icon\.png/g, () => iconUri)
html = html.replace(/<title>[^<]*<\/title>/, () => '<title>光学实验室 · 离线版</title>')

const inlineBundle = bundle.replace(/<\/script/gi, () => '<\\/script')
const tail = `${bootstrap}\n<script>${inlineBundle}</script>\n`
if (!html.includes('</body>')) throw new Error('no </body> tag')
html = html.replace('</body>', () => tail + '</body>')

const outPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(root, '光学实验室-离线单文件.html')
fs.writeFileSync(outPath, html)
const mb = (fs.statSync(outPath).size / 1048576).toFixed(2)
console.log(`standalone html: ${outPath}`)
console.log(`  bundle: ${bundleName}`)
console.log(`  inlined assets: ${usedFiles.size} (+ FFD_BFD, icon.png), locales: ${LANGS.join('/')}`)
console.log(`  size: ${mb} MB`)
