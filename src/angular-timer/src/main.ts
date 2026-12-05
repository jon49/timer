import { provideZoneChangeDetection } from "@angular/core"
import { bootstrapApplication } from "@angular/platform-browser"
import { App } from "./app"
import "./timer/timer-navigation"

// zone.js tells Angular when each task (a click, a timeout) ends, and it
// renders then, in the same task, rather than on the next frame.
bootstrapApplication(App, { providers: [provideZoneChangeDetection()] }).catch(e => console.error(e))
