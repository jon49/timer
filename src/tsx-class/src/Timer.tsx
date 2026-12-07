import { Component } from "../compiler/runtime.ts"
import { formatClock, getAlarm, playAlarm } from "./shared/alarm.ts"
import { timerStore } from "./shared/data-store.ts"
import { tickCoordinator } from "./shared/tick-coordinator.ts"
import type { TimerData } from "./shared/types"
import { formatTime, type TimerState } from "./shared/utils.ts"
import TimerSettings from "./TimerSettings.tsx"

const limits = { hours: 23, minutes: 59, seconds: 59 }

export default class Timer extends Component<{ id: number, onDelete: () => void }> {
    timer = timerStore.getTimer(this.props.id)
    state: TimerState = "stopped"
    timeLeft = 0
    alarmTitle = ""
    showSettings = false
    editing = false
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
        this.timer = { ...this.timer, ...patch }
        timerStore.updateTimer(this.timer)
    }

    setTime(e: Event) {
        let input = e.target as HTMLInputElement
        let name = input.name as keyof typeof limits
        let value = +input.value
        if (Number.isInteger(value) && value >= 0 && value <= limits[name]) {
            this.save({ [name]: value })
        }
        input.value = formatTime(this.timer[name])
    }

    total() {
        let { hours, minutes, seconds } = this.timer
        return hours * 3600 + minutes * 60 + seconds
    }

    // The time's inputs show while it's being edited, and while it's zero (as a
    // new timer's is), since there's nothing to show then. A running timer
    // keeps going; a new time is for its next start.
    showEntry() {
        return this.editing || this.total() === 0
    }

    // The countdown while running, 00:00:00 while ringing, else the set time.
    time() {
        return formatClock(this.state === "running" ? this.timeLeft : this.state === "alarm" ? 0 : this.total())
    }

    editTime() {
        this.editing = true
        // The inputs have to show before they can take the focus.
        this.update()
        this.hours.focus()
    }

    leaveTimeEntry(e: FocusEvent) {
        if (!this.timeEntry.contains(e.relatedTarget as Node | null)) this.editing = false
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
        this.timeLeft = total
        this.state = "running"
        tickCoordinator.subscribe(this.props.id, now => {
            this.timeLeft = total - Math.floor((now - begin) / 1e3)
            this.update()
        })
        this.timeout = setTimeout(() => this.ring(), total * 1e3)
    }

    stop() {
        this.clear()
        this.state = "stopped"
    }

    ring() {
        this.clear()
        this.state = "alarm"
        // With the focus ring, even after a mouse click (a plain focus() has none
        // then). Blurred first, since focusing the button that already has the
        // focus (Start was clicked) changes nothing.
        this.clock.blur()
        this.clock.focus({ focusVisible: true })
        let sound = getAlarm(this.timer.sound, timerStore.data.allowedSounds)
        if (sound) {
            this.alarmTitle = sound.title
            this.stopAudio = playAlarm(new Audio(), sound)
        }
        // Stop the alarm after 2 minutes, with a sound or without one.
        this.autoStop = setTimeout(() => {
            this.stop()
            this.update()
        }, 12e4)
        this.update()
    }

    toggle() {
        if (this.state === "stopped") this.start()
        else this.stop()
    }

    render() {
        return <article>
            <header class="timer-title">
                <label for={`timerTitle${this.props.id}`} aria-label="Timer Title">&#9998;</label>
                <input id={`timerTitle${this.props.id}`} class="plain" onchange={(_, input) => this.save({ title: input.value })}
                    value={this.timer.title} name="title" type="text" placeholder="Title" />
                <button class="plain" onclick={() => this.props.onDelete()} aria-label="Delete timer">❌</button>
            </header>

            <button class="plain time" onclick={this.editTime} title="Edit time" hidden={this.showEntry()}
                ><span aria-hidden="true">&#9998;</span> {this.time()}</button>
            <fieldset ref={this.timeEntry} class="nc-join time-entry" hidden={!this.showEntry()} onchange={this.setTime}
                onfocusin={() => this.editing = true} onfocusout={this.leaveTimeEntry}>
                <input ref={this.hours} value={formatTime(this.timer.hours)} name="hours" type="number" placeholder="h" />
                <input value={formatTime(this.timer.minutes)} name="minutes" type="number" placeholder="m" />
                <input value={formatTime(this.timer.seconds)} name="seconds" type="number" placeholder="s" />
            </fieldset>

            <div class="flex justify-between">
                <div class="flex">
                    <button ref={this.clock} class="clock" onclick={this.toggle} style="width: 140px;"
                        title={this.state === "alarm" ? this.alarmTitle : "Click to stop."}
                        aria-label={this.state === "running" ? "Click to stop." : "Click to start."}
                    >{this.state === "stopped" ? "Start" : "Stop"}</button>
                    <button onclick={this.start} hidden={this.state === "stopped"} aria-label="Restart">&#8635;</button>
                    <button onclick={() => this.showSettings = true} aria-label="Timer options">&#9881;</button>
                </div>
            </div>

            {this.showSettings &&
                <TimerSettings sound={this.timer.sound} onSound={sound => this.save({ sound })} onClose={() => this.showSettings = false} />}
        </article>
    }
}
