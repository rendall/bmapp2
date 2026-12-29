import { mount } from 'svelte'
import '@fontsource-variable/dm-sans'
import './app.css'
import './landscape.css'
import './portrait.css'
import App from './App.svelte'

mount(App, { target: document.getElementById('app')! })
