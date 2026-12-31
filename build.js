import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// 直接生成到旧版编辑器路径，保留双击打开和已有本地工程。
const { output } = await build({ build: { write: false } })
const html = output.find((file) => file.fileName === 'index.html')
if (!html || output.length !== 1) throw Error('编辑器未能打包成单文件')
const license = await readFile('src/fonts/OFL.txt', 'utf8')
await writeFile('typehelp-editor.html', html.source + '\n<!--\n' + license + '\n-->\n')
