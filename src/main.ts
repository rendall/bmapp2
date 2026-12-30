import { mount } from 'svelte'
import '@fontsource-variable/dm-sans'
import './app.css'
import './appearance.css'
import './mobile.css'
import './landscape.css'
import App from './App.svelte'

mount(App, { target: document.getElementById('app')! })
