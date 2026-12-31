<script setup>
defineProps({ name: String, size: { default: 18 } })
const paths = {
  timeline: 'M4 4h16v16H4z M4 9h16M9 9v11M4 14.5h16M14.5 9v11',
  scenes: 'M6 3h9l4 4v14H6z M14 3v6h5M10 13h5m-5 4h4',
  people: 'M15 21v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q5 3 0 7m1 4q4 1 4 6',
  rooms: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  times: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  clues: 'M4 3h6v6H4zM14 15h6v6h-6zM7 9v7q0 2 2 2h5M10 6h5q2 0 2 2v7',
  validate: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
  play: 'M6 4l13 8-13 8z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  upload: 'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M6 18 18 6',
  down: 'M6 9l6 6 6-6',
  next: 'M9 6l6 6-6 6',
  check: 'M4 12l5 5L20 6',
  cloud: 'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9M9 16l3 3 6-6',
  edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  folder: 'M3 5h7l2 2h9v13H3z',
  pen: 'm4 20 3-6L18 3l3 3-11 11zM14 7l3 3M4 20l-1 1',
  eye: 'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  arrow: 'M3 12h18m-6-6 6 6-6 6',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  pin: 'M6 3h12l-2 3v5l3 4H5l3-4V6zM12 15v6',
  alert: 'M12 3 2 21h20zM12 9v5m0 3v.1',
  terminal: 'M5 6l6 6-6 6m8 0h6',
}
</script>
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="name === 'more' ? 3.5 : 1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
