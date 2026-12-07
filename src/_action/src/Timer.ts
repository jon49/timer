import { formatClock, getAlarm, playAlarm } from "./shared/alarm.js"
import { timerStore } from "./shared/data-store.js"
import { soundOptions } from "./shared/sounds.js"
import { tickCoordinator } from "./shared/tick-coordinator.js"
import type { TimerData } from "./shared/types.js"
import { cloneDialog, timerTemplate, timers } from "./page.js"
import { formatTime, getXElements, showDialog, type TimerState } from "./shared/utils.js"

let limits = { hours: 23, minutes: 59, seconds: 59 }

// What stopAudio is when there's nothing to stop: one function for every timer.
let noop = () => { }

let soundRadiosHTML = [["default", "Default"], ...soundOptions].map(([value, text]) =>
  `<label><input type="radio" name="sound" value="${value}">${text}</label>`).join("")

// The first element in `card` that matches `selector`. A function, not a
// method, so the minifier can shorten its name.
function querySelector<T extends HTMLElement>(card: HTMLElement, selector: string) {
  return card.querySelector(selector) as T
}

// A timer's run state. Of its elements it keeps only the card, and finds the
// rest in it when it changes them; its saved data is in the store.
export class Timer {
  id: number
  card: HTMLElement
  state: TimerState = "stopped"
  editing = false
  startedAt = 0
  totalTime = 0
  clockTimeoutId = 0
  alarmTimeoutId = 0
  stopAudio = noop

  constructor(timer: TimerData) {
    this.id = timer.id
    let card = this.card = (timerTemplate.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement
    let title = querySelector<HTMLInputElement>(card, "[name=title]")
    title.id = querySelector<HTMLLabelElement>(card, "label").htmlFor = `timerTitle${timer.id}`
    title.value = timer.title
    for (let input of querySelector(card, ".time-entry").querySelectorAll("input")) {
      input.value = formatTime(timer[input.name as keyof typeof limits])
    }
    card.app = this
    this.showTime()
    timers.append(card)
  }

  // The time is the text after the pencil, which is rewritten in place.
  set time(text: string) {
    (querySelector(this.card, ".time").lastChild as Text).data = text
  }

  get clock() {
    return querySelector<HTMLButtonElement>(this.card, ".clock")
  }

  get timer() {
    return timerStore.getTimer(this.id)
  }

  update(patch: Partial<TimerData>) {
    timerStore.updateTimer({ ...this.timer, ...patch })
  }

  saveTitle(e: Event) {
    this.update({ title: (e.target as HTMLInputElement).value })
  }

  saveTime(e: Event) {
    let input = e.target as HTMLInputElement
    let name = input.name as keyof typeof limits
    let value = +input.value
    if (Number.isInteger(value) && value >= 0 && value <= limits[name]) {
      this.update({ [name]: value })
    }
    input.value = formatTime(this.timer[name])
    // A running timer keeps going; the new time is for its next start.
    this.showTime()
  }

  // The time's inputs show while it's being edited, and while it's zero (as a
  // new timer's is), since there's nothing to show then.
  showTime() {
    let total = timerStore.getTotalTime(this.id)
    let entry = this.editing || total === 0
    this.time = this.timeText()
    querySelector(this.card, ".time").hidden = entry
    querySelector(this.card, ".time-entry").hidden = !entry
  }

  // The countdown while running, 00:00:00 while ringing, else the set time.
  timeText() {
    if (this.state === "running") return formatClock(this.totalTime - (Math.floor(Date.now() / 1e3) - this.startedAt))
    return formatClock(this.state === "alarm" ? 0 : timerStore.getTotalTime(this.id))
  }

  editTime() {
    this.editing = true
    this.showTime()
    querySelector<HTMLInputElement>(this.card, ".time-entry input").focus()
  }

  // The inputs stay while the focus is in them.
  startEditing() {
    this.editing = true
  }

  stopEditing(e: FocusEvent) {
    if (querySelector(this.card, ".time-entry").contains(e.relatedTarget as Node | null)) return
    this.editing = false
    this.showTime()
  }

  openSettings() {
    let dialog = cloneDialog("timerSettings")
    let { sounds } = getXElements<{ sounds: HTMLFieldSetElement }>(dialog)
    sounds.insertAdjacentHTML("beforeend", soundRadiosHTML)
    let sound = this.timer.sound ?? "default"
    for (let radio of sounds.querySelectorAll<HTMLInputElement>("input")) {
      radio.checked = radio.value === sound
    }
    showDialog(dialog, this)
  }

  saveSound(e: Event) {
    let value = (e.target as HTMLInputElement).value
    this.update({ sound: value === "default" ? null : value })
  }

  deleteTimer() {
    this.stop()
    timerStore.deleteTimer(this.id)
    this.card.remove()
  }

  toggleTimerState() {
    if (this.state === "stopped") {
      this.start()
    } else {
      this.stop()
    }
  }

  // Also restarts a running or ringing timer.
  start() {
    this.clear()
    this.state = "running"
    this.startedAt = Math.floor(Date.now() / 1e3)
    this.totalTime = timerStore.getTotalTime(this.id)
    let clock = this.clock
    clock.textContent = "Stop"
    clock.title = "Click to stop."
    clock.ariaLabel = "Click to stop."
    querySelector(this.card, ".restart").hidden = false
    this.showTime()
    tickCoordinator.subscribe(this)
    this.clockTimeoutId = setTimeout(() => this.startAlarm(), this.totalTime * 1e3)
  }

  stop() {
    this.clear()
    this.state = "stopped"
    let clock = this.clock
    clock.textContent = "Start"
    clock.title = "Click to stop."
    clock.ariaLabel = "Click to start."
    querySelector(this.card, ".restart").hidden = true
    this.showTime()
  }

  clear() {
    tickCoordinator.unsubscribe(this)
    clearTimeout(this.clockTimeoutId)
    clearTimeout(this.alarmTimeoutId)
    this.stopAudio()
    this.stopAudio = noop
  }

  startAlarm() {
    this.clear()
    this.state = "alarm"
    let clock = this.clock
    clock.textContent = "Stop"
    clock.ariaLabel = "Click to start."
    // With the focus ring, even after a mouse click (a plain focus() has none
    // then). Blurred first, since focusing the button that already has the
    // focus (Start was clicked) changes nothing.
    clock.blur()
    clock.focus({ focusVisible: true })
    this.showTime()

    let sound = getAlarm(this.timer.sound, timerStore.data.allowedSounds)
    if (!sound) return
    clock.title = sound.title
    this.stopAudio = playAlarm(new Audio(), sound)
    // Stop the alarm after 2 minutes.
    this.alarmTimeoutId = setTimeout(() => this.stop(), 12e4)
  }

  tick(now: number) {
    this.time = formatClock(this.totalTime - (now - this.startedAt))
  }
}
