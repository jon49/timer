import { formatClock, getAlarm, playAlarm } from "../shared/alarm"
import { timerStore } from "../shared/data-store"
import { tickCoordinator } from "../shared/tick-coordinator"
import type { TimerData } from "../shared/types"
import { formatTime, type TimerState } from "../shared/utils"
import { openDialog, template } from "./dom"

const limits = { hours: 23, minutes: 59, seconds: 59 }
type Action = "deleteTimer" | "editTime" | "toggle" | "start" | "openOptions"

// <timer-card>: runs one timer's card, whose markup is Timer.astro's. It
// listens on itself, so the clicks and changes in its options dialog, which
// opens inside it, come here too.
export class TimerCard extends HTMLElement {
    timerId = 0
    state: TimerState = "stopped"
    editing = false
    startedAt = 0
    duration = 0
    timeout = 0
    autoStop = 0
    stopAudio = () => { }
    article!: HTMLElement
    timeButton!: HTMLButtonElement
    time!: Text
    timeEntry!: HTMLFieldSetElement
    clock!: HTMLButtonElement
    restart!: HTMLButtonElement

    static create(id: number) {
        let card = template("timer").firstElementChild as TimerCard
        card.setup(id)
        return card
    }

    setup(id: number) {
        this.timerId = id
        let timer = this.timer
        this.article = this.firstElementChild as HTMLElement
        let title = this.querySelector<HTMLInputElement>("input[name=title]")!
        title.id = this.querySelector("label")!.htmlFor = `timerTitle${id}`
        title.value = timer.title
        this.timeButton = this.querySelector(".time")!
        this.time = this.timeButton.lastChild as Text
        this.timeEntry = this.querySelector(".time-entry")!
        for (let input of this.timeEntry.querySelectorAll("input")) {
            input.value = formatTime(timer[input.name as keyof typeof limits])
        }
        this.clock = this.querySelector(".clock")!
        this.restart = this.querySelector("[data-action=start]")!
        for (let type of ["click", "change", "focusin", "focusout"]) this.addEventListener(type, this)
        this.showTime()
    }

    disconnectedCallback() {
        this.clear()
    }

    handleEvent(event: Event) {
        let target = event.target as HTMLInputElement
        if (event.type === "click") {
            let action = target.closest<HTMLElement>("[data-action]")?.dataset.action as Action | undefined
            if (action) this[action]()
        } else if (event.type === "change") {
            if (target.name === "title") this.save({ title: target.value })
            else if (target.name === "sound") this.save({ sound: target.value === "default" ? null : target.value })
            else if (target.name in limits) this.setTime(target)
        } else if (this.timeEntry.contains(target)) {
            // The inputs stay while the focus is in them.
            let related = (event as FocusEvent).relatedTarget as Node | null
            if (event.type === "focusin") this.editing = true
            else if (!this.timeEntry.contains(related)) {
                this.editing = false
                this.showTime()
            }
        }
    }

    get timer() {
        return timerStore.getTimer(this.timerId)
    }

    save(patch: Partial<TimerData>) {
        timerStore.updateTimer({ ...this.timer, ...patch })
    }

    setTime(input: HTMLInputElement) {
        let name = input.name as keyof typeof limits
        let value = +input.value
        if (Number.isInteger(value) && value >= 0 && value <= limits[name]) {
            this.save({ [name]: value })
        }
        input.value = formatTime(this.timer[name])
        // A running timer keeps going; the new time is for its next start.
        this.showTime()
    }

    // The time's inputs show while it's being edited, and while it's zero (as a
    // new timer's is), since there's nothing to show then.
    showTime() {
        let total = timerStore.getTotalTime(this.timerId)
        let entry = this.editing || total === 0
        this.time.data = this.timeText()
        this.timeButton.hidden = entry
        this.timeEntry.hidden = !entry
    }

    // The countdown while running, 00:00:00 while ringing, else the set time.
    timeText(now = Math.floor(Date.now() / 1e3)) {
        return formatClock(
            this.state === "running" ? this.duration - (now - this.startedAt)
            : this.state === "alarm" ? 0
            : timerStore.getTotalTime(this.timerId))
    }

    editTime() {
        this.editing = true
        this.showTime()
        this.timeEntry.querySelector("input")!.focus()
    }

    toggle() {
        if (this.state === "stopped") this.start()
        else this.stop()
    }

    // Also restarts a running or ringing timer.
    start() {
        this.clear()
        this.startedAt = Math.floor(Date.now() / 1e3)
        this.duration = timerStore.getTotalTime(this.timerId)
        this.setState("running")
        tickCoordinator.subscribe(this.timerId, now => this.time.data = this.timeText(now))
        this.timeout = setTimeout(() => this.ring(), this.duration * 1e3)
    }

    stop() {
        this.clear()
        this.setState("stopped")
    }

    ring() {
        this.clear()
        let sound = getAlarm(this.timer.sound, timerStore.data.allowedSounds)
        this.setState("alarm", sound?.title)
        // With the focus ring, even after a mouse click (a plain focus() has none
        // then). Blurred first, since focusing the button that already has the
        // focus (Start was clicked) changes nothing.
        this.clock.blur()
        this.clock.focus({ focusVisible: true })
        if (!sound) return
        this.stopAudio = playAlarm(new Audio(), sound)
        // Stop the alarm after 2 minutes.
        this.autoStop = setTimeout(() => this.stop(), 12e4)
    }

    setState(state: TimerState, title = "Click to stop.") {
        this.state = state
        this.clock.textContent = state === "stopped" ? "Start" : "Stop"
        this.clock.title = title
        this.clock.ariaLabel = state === "running" ? "Click to stop." : "Click to start."
        this.restart.hidden = state === "stopped"
        this.showTime()
    }

    clear() {
        tickCoordinator.unsubscribe(this.timerId)
        clearTimeout(this.timeout)
        clearTimeout(this.autoStop)
        this.stopAudio()
        this.stopAudio = () => { }
    }

    deleteTimer() {
        timerStore.deleteTimer(this.timerId)
        // disconnectedCallback stops it.
        this.remove()
    }

    // In the article, not beside it: a top-level <article> in <main> is a card.
    openOptions() {
        let sound = this.timer.sound ?? "default"
        openDialog("timer-options", this.article, dialog => {
            for (let radio of dialog.querySelectorAll("input")) radio.checked = radio.value === sound
        })
    }
}

customElements.define("timer-card", TimerCard)
