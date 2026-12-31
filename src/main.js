import { createApp } from 'vue'
import App from './App.vue'
import Icon from './Icon.vue'
import './fonts/font.css'
import './style.css'

createApp(App).component('Icon', Icon).mount('#app')
