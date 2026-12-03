import { Component, effect, ElementRef, inject, input, model, output, signal } from "@angular/core"
import { getAlarm, playAlarm } from "../shared/alarm"
import { timerStore } from "../shared/data-store"
import { tickCoordinator } from "../shared/tick-coordinator"
import type { TimerState } from "../shared/utils"

// The Start/Stop button, and the countdown behind it. The time left goes to
// `timeLeft`, for the card's time to show.
@Component({
    selector: "button[app-count-down-timer]",
    template: `{{ state() === "stopped" ? "Start" : "Stop" }}`,
    host: {
        class: "clock",
        style: "width: 140px",
        "[title]": `state() === "alarm" ? alarmTitle() : "Click to stop."`,
        "[attr.aria-label]": `state() === "running" ? "Click to stop." : "Click to start."`,
        "(click)": "toggle()",
    },
})
export class CountDownTimer {
    readonly timerId = input.required<number>()
    readonly sound = input.required<string | null>()
    readonly startedAt = input.required<number>()
    readonly state = model.required<TimerState>()
    readonly started = output()
    readonly timeLeft = output<number>()
    protected alarmTitle = signal("")
    private button: HTMLButtonElement = inject(ElementRef).nativeElement

    constructor() {
        // Running: count down from the wall clock. Re-runs when restarted
        // (`startedAt` changes); the cleanup runs on stop, alarm, or destroy.
        effect(onCleanup => {
            if (this.state() !== "running") return
            const id = this.timerId()
            const start = Math.floor(this.startedAt() / 1e3)
            const total = timerStore.getTotalTime(id)
            this.timeLeft.emit(total)
            tickCoordinator.subscribe(id, now => this.timeLeft.emit(total - (now - start)))
            const timeout = setTimeout(() => this.state.set("alarm"), total * 1e3)
            onCleanup(() => {
                tickCoordinator.unsubscribe(id)
                clearTimeout(timeout)
            })
        })

        // Alarm: play the sound, auto-stop after 2 minutes.
        effect(onCleanup => {
            if (this.state() !== "alarm") return
            // With the focus ring, even after a mouse click (a plain focus() has none
            // then). Blurred first, since focusing the button that already has the
            // focus (Start was clicked) changes nothing.
            this.button.blur()
            this.button.focus({ focusVisible: true })
            const soundInfo = getAlarm(this.sound(), timerStore.data.allowedSounds)
            if (!soundInfo) return
            this.alarmTitle.set(soundInfo.title)
            const stopAudio = playAlarm(new Audio(), soundInfo)
            const autoStop = setTimeout(() => this.state.set("stopped"), 12e4)
            onCleanup(() => {
                clearTimeout(autoStop)
                stopAudio()
            })
        })
    }

    protected toggle() {
        if (this.state() === "stopped") {
            this.started.emit()
        } else {
            this.state.set("stopped")
        }
    }
}
