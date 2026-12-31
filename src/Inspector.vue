<script setup>
import { computed, ref } from 'vue'
import { code, numSort } from './project'
const props = defineProps(['scene', 'project'])
const emit = defineEmits(['remove', 'link', 'close', 'notify', 'navigate'])
const tab = ref('content')
const byId = (id) => props.project.scenes.find((x) => x.uid === id)
const number = computed(() => code(props.scene))
const act = computed({
  get: () => props.scene.act,
  set: (value) => {
    props.scene.act = Math.min(99, Math.max(1, parseInt(value) || 1))
  },
})
function toggle(id) {
  const ids = props.scene.people
  props.scene.people = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].sort(numSort)
}
async function copy() {
  try {
    await navigator.clipboard.writeText(number.value)
    emit('notify', '已复制档案编号')
  } catch {
    prompt('复制档案编号', number.value)
  }
}
</script>
<template>
  <div class="scene-editor">
    <div class="between">
      <h2>场景编辑</h2>
      <div class="actions">
        <button class="plain danger" aria-label="删除场景" @click="emit('remove')">删除场景</button>
        <button class="plain mobile-close" aria-label="关闭编辑" @click="emit('close')">
          <Icon name="close" />
        </button>
      </div>
    </div>

    <div class="details">
      <div>
        <div class="between title-line">
          <label for="scene-title">场景标题</label>
          <button class="plain archive-number" aria-label="复制档案编号" title="复制档案编号" @click="copy">
            <code>{{ number }}</code>
            <Icon name="copy" :size="14" />
          </button>
        </div>
        <input id="scene-title" v-model="scene.title" placeholder="未命名场景" />
      </div>
      <div class="setting">
        <label>
          时间点
          <select v-model="scene.time">
            <option v-for="t in project.times" :key="t.code" :value="t.code">{{ t.label }} · {{ t.code }}</option>
          </select>
        </label>
        <label>
          所在地点
          <select v-model="scene.room">
            <option v-for="r in project.rooms" :key="r.code" :value="r.code">{{ r.name }} · {{ r.code }}</option>
          </select>
        </label>
      </div>
      <div class="visibility">
        <label>
          章节
          <input type="number" min="1" max="99" v-model.lazy="act" />
        </label>
        <label title="章节开放时，玩家就能看到这份档案">
          <input type="checkbox" v-model="scene.initial" />
          初始可见
        </label>
        <label title="玩家找到本章所有必读档案后，下一章就会开放">
          <input type="checkbox" v-model="scene.required" />
          必读档案
        </label>
      </div>
    </div>

    <div role="group" aria-label="在场人物">
      <div class="between people-heading">
        在场人物
        <button class="plain" @click="emit('navigate', 'people')">
          {{ project.people.length ? '管理人物' : '添加人物' }}
        </button>
      </div>
      <div v-if="project.people.length" class="people">
        <label v-for="p in project.people" :key="p.id" :title="[p.name, p.role].filter(Boolean).join(' · ')">
          <input type="checkbox" :checked="scene.people.includes(p.id)" @change="toggle(p.id)" />
          <span class="person-id">{{ p.id }}</span>
          <span class="person-name">{{ p.name }}</span>
        </label>
      </div>
      <p v-else class="guidance">先添加人物，再勾选谁在这个场景里。</p>
    </div>

    <div class="writing">
      <div class="sections">
        <button
          v-for="(name, k) in { content: '档案正文', notes: '作者备注', links: '线索' }"
          :key="k"
          class="plain"
          :aria-pressed="tab === k"
          @click="tab = k"
        >
          {{ name }}
          <span v-if="k === 'links'">{{ scene.links.length }}</span>
        </button>
      </div>
      <template v-if="tab === 'content'">
        <textarea
          aria-label="档案正文"
          rows="6"
          v-model="scene.text"
          placeholder="写下玩家会读到的场景描述或对白…"
        ></textarea>
        <div class="between guidance">
          <span>用人物编号标记对白，如「{{ scene.people[0] || project.people[0]?.id || '1' }}：你好」</span>
          <span>{{ scene.text.length }} 字</span>
        </div>
      </template>
      <textarea
        v-else-if="tab === 'notes'"
        rows="6"
        aria-label="作者备注"
        placeholder="记录创作思路，仅作者可见"
        v-model="scene.notes"
      ></textarea>
      <template v-else>
        <p v-if="!scene.links.length" class="guidance">
          {{ project.scenes.length < 2 ? '先新建第二个场景，就能用线索关联两个场景。' : '添加线索，让玩家从这份档案找到下一个场景。' }}
        </p>
        <div class="row clue" v-for="(link, i) in scene.links" :key="i">
          <button class="plain clue-target" @click="emit('link', link)">
            {{ byId(link.to)?.title || '目标缺失' }}
            <span v-if="link.note">{{ link.note }}</span>
          </button>
          <button class="plain danger" @click="scene.links.splice(i, 1)" aria-label="移除线索">移除</button>
        </div>
        <button :disabled="project.scenes.length < 2" @click="emit('link')">添加线索</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.scene-editor {
  display: flex;
  flex-direction: column;
  flex: 1 0 auto;
  gap: 14px;
  color: var(--text);
  background: var(--surface);
}

.scene-editor .plain {
  font-size: 13px;
}

.details {
  display: grid;
  gap: 12px;
}

.details label {
  gap: 5px;
  font-size: 13px;
  line-height: 18px;
}

.title-line {
  margin-bottom: 4px;
  white-space: nowrap;
}

.archive-number {
  height: auto;
  min-height: 24px;
  white-space: normal;
  color: var(--secondary);
}

.archive-number code {
  min-width: 0;
  font-size: 13px;
  overflow-wrap: anywhere;
}

#scene-title,
.setting select,
.visibility input[type='number'] {
  height: 36px;
  padding: 5px 8px;
  font-size: 14px;
}

#scene-title {
  font-size: 16px;
  font-weight: 600;
}

.setting,
.people {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 12px;
}

.visibility,
.visibility label,
.people label {
  display: flex;
  align-items: center;
  cursor: pointer;
}

.visibility {
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
}

.visibility label {
  white-space: nowrap;
  min-height: 30px;
}

.visibility input[type='number'] {
  width: 52px;
  height: 30px;
  padding-inline: 5px;
}

.scene-editor input[type='checkbox'] {
  flex: none;
  width: 16px;
  height: 16px;
  margin: 0;
  cursor: pointer;
  accent-color: var(--accent);
}

.people-heading {
  color: var(--secondary);
  font-size: 13px;
  margin-bottom: 3px;
}

.people-heading button {
  color: var(--accent);
}

.people {
  max-height: 96px;
  overflow: auto;
}

.people label {
  gap: 7px;
  min-height: 32px;
  font-size: 14px;
  color: var(--text);
}

.people label:hover {
  background: var(--bg);
}

.person-id {
  color: var(--secondary);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.person-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.writing {
  display: flex;
  flex-direction: column;
  flex: 1 0 auto;
  gap: 10px;
}

.sections {
  display: flex;
  gap: clamp(12px, 1.6vw, 24px);
  border-bottom: 1px solid var(--line);
}

.sections .plain {
  height: 36px;
  border-radius: 0;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  font-size: 14px;
  white-space: nowrap;
}

.sections button[aria-pressed='true'] {
  color: var(--accent);
  border-color: currentColor;
  font-weight: 600;
}

.writing textarea {
  flex: 1 0 208px;
  min-height: 208px;
  padding: 10px 12px;
  font-size: 15px;
  line-height: 1.8;
}

.guidance {
  color: var(--secondary);
  font-size: 12px;
  line-height: 1.6;
}

.guidance span:last-child {
  white-space: nowrap;
  color: var(--muted);
}

.clue .clue-target {
  flex: 1;
  display: block;
  height: auto;
  text-align: left;
  overflow-wrap: anywhere;
  color: var(--text);
  font-size: 14px;
}

.clue .clue-target:hover {
  color: var(--accent);
}

.clue span {
  display: block;
  color: var(--secondary);
  font-size: 13px;
}

.clue .danger {
  flex: none;
}

@media (max-height: 800px) {
  .scene-editor,
  .details {
    gap: 9px;
  }
}
</style>
