<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { code, numSort } from './project'
const props = defineProps(['project', 'selected', 'view'])
const emit = defineEmits(['add', 'select', 'navigate'])
const who = ref('')
const act = ref('')
const query = ref('')
const tableArea = ref()
const overflow = ref(false)
const resize = new ResizeObserver(() => {
  const area = tableArea.value
  overflow.value = !!area && area.scrollWidth > area.clientWidth + 1
})
watch(
  tableArea,
  (area, old) => {
    if (old) {
      resize.disconnect()
      overflow.value = false
    }
    if (area) {
      resize.observe(area)
      resize.observe(area.firstElementChild)
    }
  },
  { flush: 'post' },
)
onBeforeUnmount(() => resize.disconnect())
const acts = computed(() => [...new Set(props.project.scenes.map((s) => s.act))].sort((a, b) => a - b))
const times = computed(() => [...props.project.times].sort((a, b) => numSort(a.code, b.code)))
const people = computed(() => new Map(props.project.people.map((p) => [p.id, p.name])))
const colors = computed(() => new Map(props.project.people.map((p, i) => [p.id, i % 6])))
const cell = (t, r) => t + '|' + r
const filtered = computed(() =>
  props.project.scenes.filter(
    (s) =>
      (!who.value || s.people.includes(who.value)) &&
      (!act.value || s.act === act.value) &&
      (props.view !== 'scenes' ||
        [code(s), s.title, s.text].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())),
  ),
)
const matrix = computed(() => {
  const grid = new Map()
  for (const s of filtered.value) {
    const key = cell(s.time, s.room)
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push(s)
  }
  return grid
})
const sorted = computed(() => [...filtered.value].sort((a, b) => numSort(code(a), code(b))))
// 搜索词仅作用于列表，切到时间轴时移除，避免出现无效的重置按钮。
watch(
  () => props.view,
  () => {
    query.value = ''
  },
)
function reset() {
  who.value = ''
  act.value = ''
  query.value = ''
}
watch([who, act, query], () => {
  const rows = filtered.value
  if (rows.length && !rows.some((s) => s.uid === props.selected) && (who.value || act.value || query.value))
    emit('select', rows[0].uid, false, true)
})
const list = ref()
function reveal() {
  const container = tableArea.value || list.value
  container?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
defineExpose({ reset, reveal })
</script>

<template>
  <div class="toolbar">
    <label class="select">
      <select aria-label="章节筛选" v-model="act">
        <option value="">全部章节</option>
        <option v-for="n in acts" :value="n">第 {{ n }} 章</option>
      </select>
      <Icon name="down" :size="14" />
    </label>
    <label class="select">
      <select aria-label="人物筛选" v-model="who">
        <option value="">全部人物</option>
        <option v-for="p in project.people" :value="p.id">{{ p.name }}</option>
      </select>
      <Icon name="down" :size="14" />
    </label>
    <button class="plain" v-if="act || who || query" @click="reset">重置</button>
    <div class="toggle" role="group" aria-label="选择场景视图">
      <button
        v-for="(name, k) in { timeline: '时间轴', scenes: '列表' }"
        :title="name"
        :aria-label="name"
        :aria-pressed="view === k"
        @click="emit('navigate', k)"
      >
        <Icon :name="k === 'scenes' ? 'list' : k" :size="16" />
        <span>{{ name }}</span>
      </button>
    </div>
  </div>
  <div
    ref="tableArea"
    class="matrix"
    v-if="view === 'timeline' && times.length && project.rooms.length"
    tabindex="0"
    aria-label="场景时间轴"
  >
    <table :style="{ '--places': project.rooms.length }">
      <thead>
        <tr>
          <th scope="col">
            <Icon name="times" :size="15" />
            时间
          </th>
          <th v-for="r in project.rooms" scope="col">
            <div class="room">
              {{ r.name }}
              <code>{{ r.code }}</code>
            </div>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="t in times" :key="t.code">
          <th scope="row">
            {{ t.label }}
            <code>{{ t.code }}</code>
          </th>
          <td v-for="r in project.rooms" :key="r.code">
            <button
              v-for="s in matrix.get(cell(t.code, r.code))"
              :key="s.uid"
              class="card"
              :title="s.title"
              :class="{ chosen: selected === s.uid }"
              :aria-pressed="selected === s.uid"
              @click="emit('select', s.uid)"
            >
              <span class="between">
                <code>{{ code(s) }}</code>
                <Icon v-if="s.initial" title="初始场景" name="pin" :size="14" />
              </span>
              <strong>{{ s.title || '未命名场景' }}</strong>
              <span class="participants">
                <span v-for="id in s.people" :key="id" :class="'actor' + colors.get(id)">
                  {{ people.get(id) || id }}
                </span>
                <span v-if="!s.people.length">未选人物</span>
              </span>
            </button>
            <button
              v-if="!matrix.has(cell(t.code, r.code))"
              class="empty"
              :title="'在' + t.label + r.name + '新建场景'"
              :aria-label="'在' + t.label + r.name + '新建场景'"
              @click="emit('add', t.code, r.code)"
            >
              <Icon name="plus" :size="17" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div v-else-if="view === 'scenes' && times.length && project.rooms.length">
    <input
      class="search"
      type="search"
      v-model="query"
      aria-label="搜索场景"
      placeholder="搜索档案编号、标题或正文"
    />
    <p v-if="!sorted.length" class="blank">
      {{ project.scenes.length ? '没有找到符合条件的场景。' : '点击「新建场景」，写下故事的第一幕。' }}
    </p>
    <div ref="list" class="rows">
      <button
        v-for="s in sorted"
        class="row"
        :aria-pressed="selected === s.uid"
        :class="{ chosen: selected === s.uid }"
        @click="emit('select', s.uid)"
      >
        <code>{{ code(s) }}</code>
        <div class="grow">
          {{ s.title }}
          <small>
            第 {{ s.act }} 章 · {{ s.initial ? '初始可见' : '待发现' }} · {{ s.required ? '必读' : '选读' }}
          </small>
        </div>
        <Icon name="next" />
      </button>
    </div>
  </div>
  <div class="blank" v-else>
    <p>先添加时间点和地点，再安排场景。</p>
    <button v-if="!times.length" @click="emit('navigate', 'times')">添加时间点</button>
    <button v-if="!project.rooms.length" @click="emit('navigate', 'rooms')">添加地点</button>
  </div>
  <div class="scope" v-if="project.scenes.length || (times.length && project.rooms.length)">
    <span>
      <template v-if="filtered.length !== project.scenes.length">{{ filtered.length }} /</template>
      {{ project.scenes.length }} 个场景
    </span>
    <button v-if="!filtered.length && (who || act || query)" @click="reset">清除筛选</button>
    <template v-else-if="view === 'timeline'">
      <span>
        <Icon name="pin" :size="14" />
        初始场景
      </span>
      <span v-if="overflow" class="scroll-tip">左右滑动查看地点</span>
      <span v-else>
        <Icon name="plus" :size="15" />
        在空位新建场景
      </span>
    </template>
  </div>
</template>
