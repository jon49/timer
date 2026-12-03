import { bootstrapApplication } from "@angular/platform-browser"
import { App } from "./app"
import "./timer/timer-navigation"

bootstrapApplication(App).catch(e => console.error(e))
