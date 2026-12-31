export const numSort = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })
export const code = (s) => [s.time, s.room, ...[...s.people].sort(numSort)].join('-')
export function validate(p) {
  const sceneBy = (id) => p.scenes.find((s) => s.uid === id)
  const person = (id) => p.people.find((x) => x.id === id)
  const room = (id) => p.rooms.find((x) => x.code === id)
  const time = (id) => p.times.find((x) => x.code === id)
  let issues = [],
    seen = new Map(),
    occup = new Map()
  for (let s of p.scenes) {
    let c = code(s)
    if (seen.has(c)) issues.push(['error', `重复文件编号 ${c}`, s.uid])
    seen.set(c, s.uid)
    if (!time(s.time) || !room(s.room) || s.people.some((x) => !person(x)))
      issues.push(['error', `无效的时间、地点或角色：${c}`, s.uid])
    if (!s.people.length) issues.push(['warn', `场景没有人物：${c}`, s.uid])
    if (!s.text.trim()) issues.push(['warn', `场景正文为空：${c}`, s.uid])
    for (let id of s.people) {
      let key = s.time + '|' + id
      if (occup.has(key)) {
        let a = occup.get(key)
        issues.push(['error', `角色 ${id} 在时间 ${s.time} 同时出现在 ${code(a)} 与 ${c}`, s.uid])
      }
      occup.set(key, s)
    }
    for (let l of s.links) {
      let target = sceneBy(l.to)
      if (!target) issues.push(['error', `线索指向不存在的场景：${c}`, s.uid])
      else if (target.act > s.act + 1)
        issues.push(['warn', `线索跨越多个章节：${c} → ${code(target)}`, s.uid])
      if (!l.note.trim()) issues.push(['warn', `线索缺少推导说明：${c}`, s.uid])
    }
  }
  let reachable = new Set(p.scenes.filter((s) => s.initial && s.act === 1).map((s) => s.uid)),
    changed = true
  while (changed) {
    changed = false
    let openAct = 1
    while (
      p.scenes.some((s) => s.act === openAct + 1) &&
      p.scenes.filter((s) => s.act === openAct && s.required).every((s) => reachable.has(s.uid))
    )
      openAct++
    for (let s of p.scenes) {
      if (s.initial && s.act <= openAct && !reachable.has(s.uid)) {
        reachable.add(s.uid)
        changed = true
      }
      if (reachable.has(s.uid))
        for (let l of s.links) {
          let t = sceneBy(l.to)
          if (t && t.act <= openAct && !reachable.has(t.uid)) {
            reachable.add(t.uid)
            changed = true
          }
        }
    }
  }
  if (!p.scenes.some((s) => s.initial && s.act === 1)) issues.push(['error', '第一章没有初始场景', null])
  if (p.scenes.length && !p.scenes.some((s) => s.required))
    issues.push(['warn', '没有设置任何必读场景', null])
  for (let s of p.scenes)
    if (!reachable.has(s.uid))
      issues.push([s.required ? 'error' : 'warn', `按已标注线索无法到达：${code(s)}`, s.uid])
  return { issues, reachable }
}
export function validProject(x) {
  const str = (v) => typeof v === 'string',
    unique = (a, k) => new Set(a.map((v) => v[k])).size === a.length
  return (
    x &&
    x.version === 1 &&
    str(x.title) &&
    Array.isArray(x.people) &&
    x.people.every((v) => v && str(v.id) && str(v.name) && str(v.role) && /^\d+$/.test(v.id)) &&
    unique(x.people, 'id') &&
    Array.isArray(x.rooms) &&
    x.rooms.every((v) => v && str(v.code) && str(v.name) && /^[A-Z0-9]+$/.test(v.code)) &&
    unique(x.rooms, 'code') &&
    Array.isArray(x.times) &&
    x.times.every((v) => v && str(v.code) && str(v.label) && /^\d+$/.test(v.code)) &&
    unique(x.times, 'code') &&
    Array.isArray(x.scenes) &&
    x.scenes.every(
      (v) =>
        v &&
        str(v.uid) &&
        str(v.time) &&
        str(v.room) &&
        Array.isArray(v.people) &&
        v.people.every(str) &&
        new Set(v.people).size === v.people.length &&
        str(v.title) &&
        str(v.text) &&
        str(v.notes) &&
        Number.isInteger(v.act) &&
        v.act >= 1 &&
        v.act <= 99 &&
        typeof v.initial === 'boolean' &&
        typeof v.required === 'boolean' &&
        Array.isArray(v.links) &&
        v.links.every((l) => l && str(l.to) && str(l.note)),
    ) &&
    unique(x.scenes, 'uid')
  )
}

export const entities = {
  people: { noun: '人物', key: 'id', label: 'name' },
  rooms: { noun: '地点', key: 'code', label: 'name' },
  times: { noun: '时段', key: 'code', label: 'label' },
}

export function updateEntity(project, kind, old, item) {
  const { key } = entities[kind]
  const list = project[kind]
  const next = item[key]
  if (list.some((x) => x !== old && x[key] === next)) throw Error('此编号已被使用')
  if (!old) {
    list.push(item)
    return
  }
  const prev = old[key]
  Object.assign(old, item)
  if (prev === next) return
  for (const s of project.scenes) {
    if (kind === 'rooms' && s.room === prev) s.room = next
    if (kind === 'times' && s.time === prev) s.time = next
    if (kind === 'people') {
      s.people = s.people.map((id) => (id === prev ? next : id))
      s.text = s.text.replace(/^(\d+)(?=[:：])/gm, (id) => (id === prev ? next : id))
    }
  }
}

export function playerData(project, preview = false) {
  const data = {
    title: project.title,
    rooms: project.rooms.map(({ code, name }) => ({ code, name })),
    times: project.times.map(({ code, label }) => ({ code, label })),
    people: project.people.map(({ id }) => ({ id })),
    scenes: project.scenes.map((s) => ({
      uid: s.uid,
      code: code(s),
      title: s.title,
      text: s.text,
      act: s.act,
      initial: s.initial,
      required: s.required,
    })),
  }
  // 保存键只与玩家实际使用的数据有关，修改作者备注不会影响进度。
  let hash = 14695981039346656037n
  if (!preview) {
    for (const char of JSON.stringify(data)) {
      hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0))) * 1099511628211n)
    }
  }
  data.saveKey = preview ? '' : 'case-player-v1-' + hash.toString(36)
  return data
}

export function renderGame(template, project, preview = false) {
  const json = JSON.stringify(playerData(project, preview)).replaceAll('<', '\\u003c')
  return template.replace('GAME_DATA_HERE', () => json)
}
