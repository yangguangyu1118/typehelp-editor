import test from 'node:test'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { code, validProject, validate, playerData, renderGame, updateEntity } from './src/project.js'

const example = JSON.parse(readFileSync('src/example.json', 'utf8'))
const template = readFileSync('src/player.html', 'utf8')

test('旧版项目仍能加载，人物编号修改同步到档案与对话', () => {
  const p = structuredClone(example)
  assert.ok(validProject(p))
  assert.deepEqual(validate(p).issues, [])
  const author = p.people[0]
  const scene = p.scenes[0]
  const old = author.id
  scene.text = old + '：内容\n' + old + ':对白\n时间 21:00'
  updateEntity(p, 'people', author, { ...author, id: '10' })
  assert.ok(code(scene).endsWith('-10'))
  assert.equal(scene.text, '10：内容\n10:对白\n时间 21:00')
  assert.ok(validProject(p))
})

test('游戏正文可包含 HTML 和替换字符，作者信息不会进入玩家数据', () => {
  const p = structuredClone(example)
  p.scenes[0].text = '</script><script>alert(1)</script> $& $1'
  const game = renderGame(template, p)
  const data = JSON.parse(
    game.match(/<script type="application\/json" id="game-data">([\s\S]+?)<\/script>/)[1],
  )
  assert.equal(data.scenes[0].text, p.scenes[0].text)
  assert.ok(!game.includes(p.scenes[0].notes))
  assert.ok(!game.includes(p.people[0].role))
  assert.ok(!('links' in data.scenes[0]))
  assert.ok(!('name' in data.people[0]))
})

test('试玩与发布存档隔离，不同正文建立不同进度，编辑备注保留进度', () => {
  const p = structuredClone(example)
  const key = playerData(p).saveKey
  assert.ok(key)
  assert.equal(playerData(p, true).saveKey, '')
  p.scenes[0].notes += '推理笔记'
  assert.equal(playerData(p).saveKey, key)
  p.scenes[0].text += '新的证据'
  assert.notEqual(playerData(p).saveKey, key)
})

// 游戏需要离线单文件运行，直接测试模板里不依赖 DOM 的匹配规则。
const rules = template.match(/<script id="matching">([\s\S]+?)<\/script>/)[1]
const { archiveKey, noteCards } = runInNewContext(rules + '\n;({ archiveKey, noteCards })')

test('时间地点固定，人物顺序任意，不能漏人、重复或混淆编号', () => {
  const key = archiveKey('04-RM-1-2-4')
  for (const ids of ['1-2-4', '1-4-2', '2-1-4', '2-4-1', '4-1-2', '4-2-1']) {
    assert.equal(archiveKey('04-rm-' + ids), key)
  }
  for (const invalid of ['04-RM-1-2-2-4', '04-RM-1-4', '04-RM-01-2-4', '03-RM-1-2-4', '04-LO-1-2-4']) {
    assert.notEqual(archiveKey(invalid), key)
  }
})

test('记事本去重标注人物、场景、时段，编号和时间内部的数字不会误标', () => {
  const game = playerData(example)
  const scene = game.scenes[0]
  const aliases = new Map([['1', '阿明']])
  const cards = (text) => noteCards(text, game, aliases, [scene])
  const [time, room, ...people] = scene.code.split('-')
  const reverse = [time,room,...people.reverse()].join('-')
  assert.equal(cards(reverse).size, 1)
  assert.equal(cards(reverse + ' ' + scene.title).size, 1)
  assert.equal(cards('阿明').get('person:1')[1], '阿明')
  assert.equal(cards('阿明、1号、１号').size, 1)
  assert.equal(cards('编号 2').get('person:2')[1], '身份未知')
  assert.equal(cards('21：00 21:00').size, 1)
  assert.equal(cards('21:00').get('time:21:00')[0], '时间')
  assert.equal(cards('112233').size, 0)
  assert.equal(cards('').size, 0)
})

test('笔记猜测不暴露隐藏场景，发现后自动显示场景标题', () => {
  const game = playerData(example)
  const target = game.scenes[1]
  const before = noteCards(target.code, game, new Map(), [])
  assert.equal(before.size, 1)
  assert.equal([...before.values()][0][0],'场景推测')
  assert.ok(!JSON.stringify([...before]).includes(target.title))
  const after = noteCards(target.code, game, new Map(), [target])
  assert.equal(after.get('scene:' + target.uid)[1], target.title)
})
