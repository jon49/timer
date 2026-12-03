import { afterNextRender, Component, computed, Injector, inject, input, linkedSignal, output, signal } from "@angular/core"
import { Dialog } from "../components/dialog"
import { formatClock } from "../shared/alarm"
import { timerStore } from "../shared/data-store"
import type { TimerData } from "../shared/types"
import { formatTime, type TimerState } from "../shared/utils"
import { CountDownTimer } from "./count-down-timer"
import { TimerSettings } from "./timer-settings"

const limits = { hours: 23, minutes: 59, seconds: 59 }

@Component({
    selector: "article[app-timer]",
    imports: [CountDownTimer, Dialog, TimerSettings],
    template: `
        <header class="timer-title">
            <label [for]="'timerTitle' + timerId()" aria-label="Timer Title">&#9998;</label>
            <input #title [id]="'timerTitle' + timerId()" class="plain" (change)="update({ title: title.value })"
                [value]="timer().title" name="title" type="text" placeholder="Title">
            <button class="plain" (click)="deleted.emit()" aria-label="Delete timer">❌</button>
        </header>

        <button class="plain time" (click)="editTime(hours)" title="Edit time" [hidden]="showEntry()">
            <span aria-hidden="true">&#9998;</span> {{ clock() }}
        </button>
        <fieldset class="nc-join time-entry" [hidden]="!showEntry()"
            (focusin)="editing.set(true)" (focusout)="leaveTimeEntry($event)">
            <input #hours (change)="setValue('hours', hours)" [value]="formatTime(timer().hours)"
                name="hours" type="number" placeholder="h">
            <input #minutes (change)="setValue('minutes', minutes)" [value]="formatTime(timer().minutes)"
                name="minutes" type="number" placeholder="m">
            <input #seconds (change)="setValue('seconds', seconds)" [value]="formatTime(timer().seconds)"
                name="seconds" type="number" placeholder="s">
        </fieldset>

        <div class="flex justify-between">
            <div class="flex">
                <button app-count-down-timer
                    [timerId]="timerId()"
                    [sound]="timer().sound"
                    [startedAt]="startedAt()"
                    [(state)]="timerState"
                    (started)="start()"
                    (timeLeft)="timeLeft.set($event)"></button>
                <button (click)="start()" [hidden]="timerState() === 'stopped'" aria-label="Restart">&#8635;</button>
                <button (click)="settingsOpen.set(true)" aria-label="Timer options">&#9881;</button>
            </div>
            @if (settingsOpen()) {
                <dialog app-dialog (closed)="settingsOpen.set(false)">
                    <article app-timer-settings data-box [sound]="timer().sound" (soundChange)="update({ sound: $event })"></article>
                </dialog>
            }
        </div>
    `,
})
export class Timer {
    readonly timerId = input.required<number>()
    readonly deleted = output()
    // Seeded from the store; every change is saved back to it.
    protected timer = linkedSignal<TimerData>(() => timerStore.getTimer(this.timerId()))
    protected timerState = signal<TimerState>("stopped")
    protected startedAt = signal(0)
    protected settingsOpen = signal(false)
    protected editing = signal(false)
    protected timeLeft = signal(0)
    protected formatTime = formatTime
    private injector = inject(Injector)

    // The time's inputs show while it's being edited, and while it's zero (as a
    // new timer's is), since there's nothing to show then. A running timer
    // keeps going; a new time is for its next start.
    private total = computed(() => this.timer().hours * 3600 + this.timer().minutes * 60 + this.timer().seconds)
    protected showEntry = computed(() => this.editing() || this.total() === 0)
    protected clock = computed(() => formatClock(
        this.timerState() === "running" ? this.timeLeft() : this.timerState() === "alarm" ? 0 : this.total()))

    protected update(patch: Partial<TimerData>) {
        this.timer.update(t => ({ ...t, ...patch }))
        timerStore.updateTimer(this.timer())
    }

    protected start() {
        this.startedAt.set(Date.now())
        this.timerState.set("running")
    }

    // The time inputs are only written when the saved time changes, so the
    // change handler validates, normalizes the displayed text and commits.
    protected setValue(name: keyof typeof limits, input: HTMLInputElement) {
        const value = +input.value
        if (!Number.isInteger(value) || value < 0 || value > limits[name]) {
            input.value = formatTime(this.timer()[name])
            return
        }
        input.value = formatTime(value)
        this.update({ [name]: value })
    }

    protected editTime(hours: HTMLInputElement) {
        this.editing.set(true)
        afterNextRender(() => hours.focus(), { injector: this.injector })
    }

    protected leaveTimeEntry(e: FocusEvent) {
        const entry = e.currentTarget as HTMLFieldSetElement
        if (!entry.contains(e.relatedTarget as Node | null)) this.editing.set(false)
    }
}
