import { createApp } from 'vue'
import App from './App.vue'
import './styles.css'
import './themes/christmas.css'
import { applyTheme } from './theme.js'

applyTheme()
createApp(App).mount('#app')
