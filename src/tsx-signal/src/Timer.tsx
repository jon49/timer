import { Component, signal } from "../compiler/runtime.ts"
import { formatClock, getAlarm, playAlarm } from "./shared/alarm.ts"
import { timerStore } from "./shared/data-store.ts"
import { tickCoordinator } from "./shared/tick-coordinator.ts"
import type { TimerData } from "./shared/types"
import { formatTime, type TimerState } from "./shared/utils.ts"
import TimerSettings from "./TimerSettings.tsx"

const limits = { hours: 23, minutes: 59, seconds: 59 }

export default class Timer extends Component<{ id: number, onDelete: () => void }> {
    timer = signal(timerStore.getTimer(this.props.id))
    state = signal<TimerState>("stopped")
    timeLeft = signal(0)
    alarmTitle = signal("")
    showSettings = signal(false)
    editing = signal(false)
    timeout = 0
    autoStop = 0
    stopAudio?: () => void

    clock!: HTMLButtonElement
    hours!: HTMLInputElement
    timeEntry!: HTMLFieldSetElement

    onDestroy() {
        this.clear()
    }

    save(patch: Partial<TimerData>) {
        this.timer.value = { ...this.timer.value, ...patch }
        timerStore.updateTimer(this.timer.value)
    }

    setTime(e: Event) {
        let input = e.target as HTMLInputElement
        let name = input.name as keyof typeof limits
        let value = +input.value
        if (Number.isInteger(value) && value >= 0 && value <= limits[name]) {
            this.save({ [name]: value })
        }
        input.value = formatTime(this.timer.value[name])
    }

    total() {
        let { hours, minutes, seconds } = this.timer.value
        return hours * 3600 + minutes * 60 + seconds
    }

    // The time's inputs show while it's being edited, and while it's zero (as a
    // new timer's is), since there's nothing to show then. A running timer
    // keeps going; a new time is for its next start.
    showEntry() {
        return this.editing.value || this.total() === 0
    }

    // The countdown while running, 00:00:00 while ringing, else the set time.
    time() {
        let state = this.state.value
        return formatClock(state === "running" ? this.timeLeft.value : state === "alarm" ? 0 : this.total())
    }

    editTime() {
        // The inputs show as soon as it's set, so they can take the focus.
        this.editing.value = true
        this.hours.focus()
    }

    leaveTimeEntry(e: FocusEvent) {
        if (!this.timeEntry.contains(e.relatedTarget as Node | null)) this.editing.value = false
    }

    clear() {
        tickCoordinator.unsubscribe(this.props.id)
        clearTimeout(this.timeout)
        clearTimeout(this.autoStop)
        this.stopAudio?.()
        this.stopAudio = undefined
    }

    // Also restarts a running or ringing timer.
    start() {
        this.clear()
        let begin = Date.now()
        let total = timerStore.getTotalTime(this.props.id)
        this.timeLeft.value = total
        this.state.value = "running"
        tickCoordinator.subscribe(this.props.id, now => {
            this.timeLeft.value = total - Math.floor((now - begin) / 1e3)
        })
        this.timeout = setTimeout(() => this.ring(), total * 1e3)
    }

    stop() {
        this.clear()
        this.state.value = "stopped"
    }

    ring() {
        this.clear()
        this.state.value = "alarm"
        // With the focus ring, even after a mouse click (a plain focus() has none
        // then). Blurred first, since focusing the button that already has the
        // focus (Start was clicked) changes nothing.
        this.clock.blur()
        this.clock.focus({ focusVisible: true })
        let sound = getAlarm(this.timer.value.sound, timerStore.data.allowedSounds)
        if (sound) {
            this.alarmTitle.value = sound.title
            this.stopAudio = playAlarm(new Audio(), sound)
        }
        // Stop the alarm after 2 minutes, with a sound or without one.
        this.autoStop = setTimeout(() => this.stop(), 12e4)
    }

    toggle() {
        if (this.state.value === "stopped") this.start()
        else this.stop()
    }

    render() {
        return <article>
            <header class="timer-title">
                <label for={`timerTitle${this.props.id}`} aria-label="Timer Title">&#9998;</label>
                <input id={`timerTitle${this.props.id}`} class="plain" onchange={(_, input) => this.save({ title: input.value })}
                    value={this.timer.value.title} name="title" type="text" placeholder="Title" />
                <button class="plain" onclick={() => this.props.onDelete()} aria-label="Delete timer">❌</button>
            </header>

            <button class="plain time" onclick={this.editTime} title="Edit time" hidden={this.showEntry()}
                ><span aria-hidden="true">&#9998;</span> {this.time()}</button>
            <fieldset ref={this.timeEntry} class="nc-join time-entry" hidden={!this.showEntry()} onchange={this.setTime}
                onfocusin={() => this.editing.value = true} onfocusout={this.leaveTimeEntry}>
                <input ref={this.hours} value={formatTime(this.timer.value.hours)} name="hours" type="number" placeholder="h" />
                <input value={formatTime(this.timer.value.minutes)} name="minutes" type="number" placeholder="m" />
                <input value={formatTime(this.timer.value.seconds)} name="seconds" type="number" placeholder="s" />
            </fieldset>

            <div class="flex justify-between">
                <div class="flex">
                    <button ref={this.clock} class="clock" onclick={this.toggle} style="width: 140px;"
                        title={this.state.value === "alarm" ? this.alarmTitle.value : "Click to stop."}
                        aria-label={this.state.value === "running" ? "Click to stop." : "Click to start."}
                    >{this.state.value === "stopped" ? "Start" : "Stop"}</button>
                    <button onclick={this.start} hidden={this.state.value === "stopped"} aria-label="Restart">&#8635;</button>
                    <button onclick={() => this.showSettings.value = true} aria-label="Timer options">&#9881;</button>
                </div>
            </div>

            {this.showSettings.value &&
                <TimerSettings sound={this.timer.value.sound} onSound={sound => this.save({ sound })} onClose={() => this.showSettings.value = false} />}
        </article>
    }
}
