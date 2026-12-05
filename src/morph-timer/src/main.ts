import "./page"
import "./lib/app-actions.ts"
import "./lib/_action.lifecycle.ts"
import "./timer-navigation"
import { actions } from "./actions"
import { render } from "./render"

Object.assign(window.app, actions)

render()
