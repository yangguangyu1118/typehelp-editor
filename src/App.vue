<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import example from './example.json'
import { validProject, validate, code, entities, updateEntity, renderGame } from './project'
import Board from './Board.vue'
import Inspector from './Inspector.vue'
import player from './player.html?raw'

const key = 'case-studio-v1'
const saved = ref(true)
function load() {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) {
      localStorage.setItem(key, JSON.stringify(example))
      return example
    }
    const data = JSON.parse(raw)
    if (validProject(data)) return data
  } catch {}
  saved.value = false
  return example
}
const project = ref(load())
const selected = ref(project.value.scenes[0]?.uid)
const byId = (id) => project.value.scenes.find((s) => s.uid === id)
const scene = computed(() => byId(selected.value))
const view = ref('timeline')
const drawer = ref(false)
const inspector = ref(false)
const nav = {
  timeline: '场景时间轴',
  scenes: '档案列表',
  people: '人物',
  rooms: '地点',
  times: '时间点',
  clues: '线索关系',
  validate: '检查故事逻辑',
}
const editing = computed(() => view.value === 'timeline' || view.value === 'scenes')
const formError = ref('')
const renaming = ref(false)
const nameInput = ref()
const projectName = ref('')
function rename() {
  projectName.value = project.value.title
  renaming.value = true
  nextTick(() => nameInput.value?.select())
}
function finishRename() {
  if (!renaming.value) return
  project.value.title = projectName.value.trim() || '未命名案件'
  renaming.value = false
}
const entity = computed(() => entities[view.value])
const checks = computed(() => validate(project.value))
const links = computed(() =>
  project.value.scenes.flatMap((source) =>
    source.links.map((link) => ({ source, link, target: byId(link.to) })),
  ),
)
const modal = ref(null)
const mode = ref('')
const draft = ref({})
const file = ref()
const preview = ref('')
const board = ref()
const editor = ref()
const notice = ref('')
let timer
function notify(message) {
  notice.value = message
  clearTimeout(timer)
  timer = setTimeout(() => (notice.value = ''), 2600)
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(project.value))
    saved.value = true
  } catch {
    saved.value = false
  }
}
watch(project, save, { deep: true })

function closePanels() {
  drawer.value = false
  inspector.value = false
}
function navigate(name) {
  closePanels()
  view.value = name
}
function select(id, focus = false, filtering = false) {
  selected.value = id
  if (filtering) return
  inspector.value = window.matchMedia('(max-width: 1000px)').matches
  if (!editing.value) view.value = 'scenes'
  nextTick(() => {
    if (editor.value) editor.value.scrollTop = 0
    if (focus || view.value === 'scenes') board.value?.reveal()
    if (focus || inspector.value) {
      const title = editor.value?.querySelector('input')
      if (focus) title?.select()
      else editor.value?.querySelector('.mobile-close')?.focus({ preventScroll: true })
    }
  })
}
function add(time, room) {
  const p = project.value
  if (!p.times.length || !p.rooms.length) return
  const first = !p.scenes.length
  const uid = crypto.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  p.scenes.push({
    uid,
    time: time || p.times[0].code,
    room: room || p.rooms[0].code,
    people: [],
    title: '新场景',
    text: '',
    notes: '',
    act: 1,
    initial: first,
    required: true,
    links: [],
  })
  board.value?.reset()
  select(uid, true)
}
function removeScene() {
  const s = scene.value
  if (!confirm('删除「' + s.title + '」及所有指向它的线索？')) return
  const p = project.value
  p.scenes = p.scenes.filter((v) => v !== s)
  for (const other of p.scenes) other.links = other.links.filter((l) => l.to !== s.uid)
  selected.value = p.scenes[0]?.uid
  inspector.value = false
}
function open(kind, data = {}) {
  formError.value = ''
  mode.value = kind
  draft.value = data
  nextTick(() => {
    modal.value.showModal()
    modal.value.querySelector('input, select')?.focus()
  })
}
function editItem(item) {
  open('item', { old: item, values: { ...item } })
}
function removeItem(item) {
  const id = item[entity.value.key]
  const used = project.value.scenes.some((s) =>
    view.value === 'people' ? s.people.includes(id) : s[view.value === 'times' ? 'time' : 'room'] === id,
  )
  if (used) return notify('请先在场景里移除对「' + item[entity.value.label] + '」的引用。')
  if (confirm('删除「' + item[entity.value.label] + '」？')) {
    const list = project.value[view.value]
    list.splice(list.indexOf(item), 1)
  }
}
function editSource(source, link) {
  select(source.uid)
  editLink(link)
}
function editLink(link) {
  const target = project.value.scenes.find((s) => s !== scene.value)
  if (!target) return notify('再新建一个场景，就可以添加它们之间的线索。')
  open('link', { old: link, values: link ? { ...link } : { to: target.uid, note: '' } })
}
function submit() {
  const { old, values } = draft.value
  if (mode.value === 'item') {
    const { key, label } = entity.value
    const item = { [key]: values[key].trim().toUpperCase(), [label]: values[label].trim() }
    if (!item[label]) {
      formError.value = '请填写名称。'
      return
    }
    if (view.value === 'people') item.role = values.role || ''
    try {
      updateEntity(project.value, view.value, old, item)
    } catch (e) {
      formError.value = e.message
      return
    }
  } else if (mode.value === 'link') {
    if (old) Object.assign(old, values)
    else scene.value.links.push(values)
  }
  modal.value.close()
}
function download(game) {
  const p = project.value
  if (game && checks.value.issues.some(([level]) => level === 'error')) {
    if (!confirm('逻辑校验存在错误，玩家可能无法通关。仍要导出游戏吗？')) return
  }
  const data = game ? renderGame(player, p) : JSON.stringify(p, null, 2)
  const url = URL.createObjectURL(
    new Blob([data], { type: game ? 'text/html;charset=utf-8' : 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = (p.title || 'case').replace(/[\\/:*?"<>|]/g, '_') + (game ? '.html' : '.json')
  a.click()
  notify(game ? '已生成游戏文件，下载后可直接打开 HTML 试玩。' : '已生成 JSON 项目备份。')
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
function play() {
  preview.value = renderGame(player, project.value, true)
  open('play')
}
async function loadFile(e) {
  const f = e.target.files[0]
  if (!f) return
  e.target.value = ''
  try {
    const data = JSON.parse(await f.text())
    if (!validProject(data)) throw Error('不支持或不完整的项目结构')
    if (!confirm('导入将替换当前本地项目，是否继续？')) return
    project.value = data
    selected.value = data.scenes[0]?.uid
    navigate('timeline')
    board.value?.reset()
    notify('项目已导入')
  } catch (err) {
    alert('导入失败：' + err.message)
  }
}
</script>

<template>
  <header>
    <div class="brand">
      <button class="mobile-menu" aria-label="菜单" :aria-expanded="drawer" @click="drawer = !drawer">
        <Icon name="menu" />
      </button>
      <svg class="logo" width="34" height="34" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
        <path d="M9 13V3.8C9 2.8 9.8 2 11 2H25C26.2 2 27 2.8 27 3.8V13h-2V4H11v9Z" />
        <path
          d="M14 7h8m-8 3h5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
        />
        <path
          fill-rule="evenodd"
          d="M4 13h28a2 2 0 0 1 0 4h-1l3 11q1 5-4 5H6q-5 0-4-5L5 17H4a2 2 0 0 1 0-4Zm5 2a1 1 0 0 0 0 2h18a1 1 0 0 0 0-2Zm1 5v2h3v-2Zm5 0v2h2v-2Zm4 0v2h2v-2Zm4 0v2h3v-2ZM8 24v2h3v-2Zm5 0v2h2v-2Zm4 0v2h2v-2Zm4 0v2h2v-2Zm4 0v2h3v-2Zm-14 4v2h14v-2Z"
        />
      </svg>
      <b>Type Help</b>
    </div>
    <div class="project">
      <input
        v-if="renaming"
        ref="nameInput"
        aria-label="项目名称"
        v-model="projectName"
        @keydown.enter="!$event.isComposing && finishRename()"
        @keydown.esc="renaming = false"
        @blur="finishRename"
      />
      <button v-else class="plain" title="修改项目名称" @click="rename">
        <span>{{ project.title || '未命名案件' }}</span>
        <Icon name="edit" :size="14" />
      </button>
      <span class="saved" :class="{ error: !saved }">
        <Icon :name="saved ? 'check' : 'alert'" :size="16" />
        {{ saved ? '已保存到本地' : '保存失败，请备份' }}
      </span>
    </div>
    <div class="actions">
      <button @click="play" title="试玩" aria-label="试玩">
        <Icon name="play" :size="16" />
        <span>试玩</span>
      </button>
      <button
        class="primary"
        aria-label="导出游戏 HTML"
        title="导出独立的 HTML 游戏文件"
        @click="download(true)"
      >
        <Icon name="download" :size="17" />
        导出游戏
      </button>
    </div>
  </header>
  <div class="shell" :class="{ writing: editing }" @keydown.esc="closePanels">
    <div class="shade" v-if="drawer || inspector" @click="closePanels"></div>
    <nav :class="{ open: drawer }">
      <template v-for="(label, id) in nav" :key="id">
        <small v-if="id === 'people'">故事设定</small>
        <small v-if="id === 'clues'">线索与检查</small>
        <button
          :title="label"
          :aria-label="label"
          :aria-current="view === id ? 'page' : undefined"
          :class="{ active: view === id }"
          @click="navigate(id)"
        >
          <Icon :name="id" />
          {{ label }}
          <span v-if="id === 'validate' && checks.issues.length" class="error">
            {{ checks.issues.length }}
          </span>
          <span v-else-if="entities[id]">{{ project[id].length }}</span>
        </button>
      </template>
      <div class="files" aria-label="项目文件">
        <button aria-label="导入项目" title="从 JSON 文件导入项目" @click="file.click()">
          <Icon name="upload" />
          导入项目
        </button>
        <input type="file" ref="file" accept=".json" hidden @change="loadFile" />
        <button aria-label="备份项目 JSON" title="导出 JSON 项目，供后续编辑" @click="download(false)">
          <Icon name="download" />
          备份项目
        </button>
      </div>
    </nav>
    <main :class="{ catalog: !editing }" :key="editing ? 'board' : view">
      <div class="heading">
        <h1>{{ nav[view] }}</h1>
        <button v-if="entity" class="primary" @click="editItem()">
          <Icon name="plus" />
          新建{{ entity.noun }}
        </button>
        <button
          v-else-if="editing && project.times.length && project.rooms.length"
          class="primary"
          @click="add()"
        >
          <Icon name="plus" />
          新建场景
        </button>
      </div>
      <Board
        v-if="editing"
        ref="board"
        :project="project"
        :selected="selected"
        :view="view"
        @add="add"
        @select="select"
        @navigate="navigate"
      />
      <template v-else-if="entity">
        <p class="intro">
          {{
            {
              people: '人物编号用来标记对白。身份和备注只有你能看到。',
              rooms: '地点编号会出现在档案编号中。玩家能查看地点名称和编号。',
              times: '时间轴按编号顺序排列。显示时间可以写成「21:00」或「雨停后」。',
            }[view]
          }}
        </p>
        <div v-if="project[view].length" class="directory">
          <div class="columns">
            <span>编号</span>
            <span>{{ view === 'times' ? '显示时间' : '名称' }}</span>
            <span v-if="view === 'people'">身份或备注</span>
          </div>
          <div class="row" v-for="item in project[view]" :key="item[entity.key]">
            <code>{{ item[entity.key] }}</code>
            <strong>{{ item[entity.label] }}</strong>
            <span v-if="view === 'people'" class="role">{{ item.role }}</span>
            <button class="plain" @click="editItem(item)">编辑</button>
            <button class="plain danger" @click="removeItem(item)">删除</button>
          </div>
        </div>
        <p class="blank" v-else>点击「新建{{ entity.noun }}」，添加故事中的第一个{{ entity.noun }}。</p>
      </template>
      <template v-else-if="view === 'clues'">
        <p class="intro">点击场景标题查看原文。线索说明只有你能看到。</p>
        <div class="links">
          <div class="row" v-for="{ source, link, target } in links">
            <div class="route">
              <button class="plain" @click="select(source.uid)">{{ source.title || '未命名场景' }}</button>
              <Icon name="arrow" :size="17" />
              <button v-if="target" class="plain" @click="select(target.uid)">
                {{ target.title || '未命名场景' }}
              </button>
              <span class="error" v-else>目标已删除</span>
            </div>
            <p>{{ link.note }}</p>
            <button @click="editSource(source, link)">编辑</button>
          </div>
          <div v-if="!links.length" class="blank">
            <p>打开一个场景，在「线索」中选择另一个场景，写下玩家能从哪里找到它。</p>
            <button @click="navigate('timeline')">前往场景时间轴</button>
          </div>
        </div>
      </template>
      <div v-else class="checks">
        <p class="intro">
          按章节和已标记的线索推算，玩家可以找到 {{ checks.reachable.size }} /
          {{ project.scenes.length }} 个场景。
        </p>
        <div v-for="[level, msg, id] in checks.issues" class="row">
          <Icon name="alert" :class="level" />
          <div class="grow">{{ msg }}</div>
          <button v-if="byId(id)" @click="select(id)">查看场景</button>
        </div>
        <p v-if="!checks.issues.length" class="ok">
          <Icon name="check" />
          检查通过
        </p>
      </div>
    </main>
    <aside v-show="editing" ref="editor" :class="{ open: inspector }">
      <Inspector
        v-if="scene"
        :key="scene.uid"
        :scene="scene"
        :project="project"
        @remove="removeScene"
        @link="editLink"
        @close="inspector = false"
        @notify="notify"
        @navigate="navigate"
      />
      <div class="blank" v-else>
        <h2>从一个场景开始</h2>
        <p>选好时间和地点，点击交叉处的加号，就可以在这里写下故事。</p>
      </div>
    </aside>
  </div>
  <dialog ref="modal" :class="{ preview: mode === 'play' }" @close="mode = ''">
    <template v-if="mode === 'play'">
      <div class="between">
        <strong>游戏试玩</strong>
        <button @click="modal.close()">
          <Icon name="close" />
          退出试玩
        </button>
      </div>
      <iframe sandbox="allow-scripts allow-forms" title="游戏试玩" :srcdoc="preview"></iframe>
    </template>
    <form v-else-if="mode" @submit.prevent="submit" @input="formError = ''">
      <template v-if="mode === 'item'">
        <h2>{{ draft.old ? '编辑' : '新建' }}{{ entity.noun }}</h2>
        <label>
          编号
          <input
            required
            :pattern="view === 'rooms' ? '[A-Za-z0-9]+' : '[0-9]+'"
            :placeholder="view === 'rooms' ? '字母或数字' : '数字'"
            v-model="draft.values[entity.key]"
          />
        </label>
        <label>
          {{ view === 'times' ? '显示时间' : '名称' }}
          <input
            required
            :placeholder="view === 'times' ? '例如 21:00' : ''"
            v-model="draft.values[entity.label]"
          />
        </label>
        <label v-if="view === 'people'">
          身份 / 备注
          <input placeholder="例如 夜班前台" v-model="draft.values.role" />
        </label>
      </template>
      <template v-if="mode === 'link'">
        <h2>{{ draft.old ? '编辑' : '添加' }}线索</h2>
        <label>
          指向的场景
          <select required v-model="draft.values.to">
            <option v-for="s in project.scenes.filter((x) => x !== scene)" :value="s.uid">
              {{ code(s) }} · {{ s.title }}
            </option>
          </select>
        </label>
        <label>
          玩家如何推导出这个场景？
          <textarea required rows="4" v-model="draft.values.note"></textarea>
        </label>
      </template>
      <div class="actions">
        <span class="error" role="alert" v-if="formError">{{ formError }}</span>
        <button type="button" @click="modal.close()">取消</button>
        <button class="primary">保存</button>
      </div>
    </form>
  </dialog>
  <div class="toast" v-if="notice" role="status">{{ notice }}</div>
</template>
