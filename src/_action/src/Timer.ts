import { formatClock, getAlarm, playAlarm } from "./shared/alarm.js"
import { timerStore } from "./shared/data-store.js"
import { soundOptions } from "./shared/sounds.js"
import { tickCoordinator } from "./shared/tick-coordinator.js"
import type { TimerData } from "./shared/types.js"
import { components } from "./shared/_action.js"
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

// Shows the time as `text`, or its inputs in its place if `entry`. The time is
// the text after the pencil, which is rewritten in place.
function showTime(card: HTMLElement, entry: boolean, text: string) {
  let time = querySelector(card, ".time");
  (time.lastChild as Text).data = text
  time.hidden = entry
  querySelector(card, ".time-entry").hidden = !entry
}

// A saved timer's card, added after the others. It gets its Timer only when
// one of its actions first runs (`data-root="timer"`), so a card no one has
// touched keeps nothing but its elements.
export function addTimerCard(timer: TimerData) {
  let card = (timerTemplate.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement
  let title = querySelector<HTMLInputElement>(card, "[name=title]")
  title.id = querySelector<HTMLLabelElement>(card, "label").htmlFor = `timerTitle${timer.id}`
  title.value = timer.title
  for (let input of querySelector(card, ".time-entry").querySelectorAll("input")) {
    input.value = formatTime(timer[input.name as keyof typeof limits])
  }
  // The inputs show while the time is zero (as a new timer's is), since
  // there's nothing to show then.
  let total = timerStore.getTotalTime(timer.id)
  showTime(card, total === 0, formatClock(total))
  timers.append(card)
}

components.timer = card => new Timer(card)

// A timer's run state. Of its elements it keeps only the card, and finds the
// rest in it when it changes them; its saved data is in the store.
class Timer {
  id: number
  card: HTMLElement
  state: TimerState = "stopped"
  editing = false
  startedAt = 0
  totalTime = 0
  clockTimeoutId = 0
  alarmTimeoutId = 0
  stopAudio = noop

  constructor(card: HTMLElement) {
    this.card = card
    // The title's id, which its label needs, is `timerTitle${id}`.
    this.id = +querySelector(card, "[name=title]").id.slice(10)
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

  // The time's inputs show while it's being edited, and while it's zero.
  showTime() {
    showTime(this.card, this.editing || timerStore.getTotalTime(this.id) === 0, this.timeText())
  }

  // The countdown while running, 00:00:00 while ringing, else the set time.
  timeText(now = Date.now()) {
    return formatClock(
      this.state === "running" ? this.totalTime - Math.floor((now - this.startedAt) / 1e3)
      : this.state === "alarm" ? 0
      : timerStore.getTotalTime(this.id))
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
    this.clear()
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

  // Draws the clock button and Restart for `state`, and the time.
  show(state: TimerState, title = "Click to stop.") {
    this.state = state
    let clock = this.clock
    clock.textContent = state === "stopped" ? "Start" : "Stop"
    clock.title = title
    clock.ariaLabel = state === "running" ? "Click to stop." : "Click to start."
    querySelector(this.card, ".restart").hidden = state === "stopped"
    this.showTime()
  }

  // Also restarts a running or ringing timer.
  start() {
    this.clear()
    this.startedAt = Date.now()
    this.totalTime = timerStore.getTotalTime(this.id)
    this.show("running")
    tickCoordinator.subscribe(this)
    this.clockTimeoutId = setTimeout(() => this.startAlarm(), this.totalTime * 1e3)
  }

  stop() {
    this.clear()
    this.show("stopped")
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
    let sound = getAlarm(this.timer.sound, timerStore.data.allowedSounds)
    this.show("alarm", sound?.title)
    // With the focus ring, even after a mouse click (a plain focus() has none
    // then). Blurred first, since focusing the button that already has the
    // focus (Start was clicked) changes nothing.
    let clock = this.clock
    clock.blur()
    clock.focus({ focusVisible: true })
    // Stop the alarm after 2 minutes, with a sound or without one.
    this.alarmTimeoutId = setTimeout(() => this.stop(), 12e4)
    if (sound) this.stopAudio = playAlarm(new Audio(), sound)
  }

  tick(now: number) {
    (querySelector(this.card, ".time").lastChild as Text).data = this.timeText(now)
  }
}
