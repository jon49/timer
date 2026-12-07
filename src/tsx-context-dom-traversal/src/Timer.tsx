import type { Life } from "../compiler/runtime.ts"
import { formatClock, getAlarm, playAlarm } from "./shared/alarm.ts"
import { timerStore } from "./shared/data-store.ts"
import { tickCoordinator } from "./shared/tick-coordinator.ts"
import type { TimerData } from "./shared/types"
import { formatTime, type TimerState } from "./shared/utils.ts"
import TimerSettings from "./TimerSettings.tsx"

const limits = { hours: 23, minutes: 59, seconds: 59 }

export default function Timer({ id, onDelete }: { id: number, onDelete: () => void }, { update, onDestroy }: Life) {
    let timer = timerStore.getTimer(id)
    // Widened: the markup reads it later, after start() and ring() change it.
    let state = "stopped" as TimerState
    let timeLeft = 0
    let alarmTitle = ""
    let showSettings = false
    let editing = false
    let timeout = 0
    let autoStop = 0
    let stopAudio = () => { }

    let clock!: HTMLButtonElement
    let hours!: HTMLInputElement
    let timeEntry!: HTMLFieldSetElement

    onDestroy(clear)

    function save(patch: Partial<TimerData>) {
        timer = { ...timer, ...patch }
        timerStore.updateTimer(timer)
    }

    function setTime(e: Event) {
        let input = e.target as HTMLInputElement
        let name = input.name as keyof typeof limits
        let value = +input.value
        if (Number.isInteger(value) && value >= 0 && value <= limits[name]) {
            save({ [name]: value })
        }
        input.value = formatTime(timer[name])
    }

    function total() {
        return timer.hours * 3600 + timer.minutes * 60 + timer.seconds
    }

    // The time's inputs show while it's being edited, and while it's zero (as a
    // new timer's is), since there's nothing to show then. A running timer
    // keeps going; a new time is for its next start.
    function showEntry() {
        return editing || total() === 0
    }

    function editTime() {
        editing = true
        // The inputs have to show before they can take the focus.
        update()
        hours.focus()
    }

    function leaveTimeEntry(e: FocusEvent) {
        if (!timeEntry.contains(e.relatedTarget as Node | null)) editing = false
    }

    function clear() {
        tickCoordinator.unsubscribe(id)
        clearTimeout(timeout)
        clearTimeout(autoStop)
        stopAudio()
        stopAudio = () => { }
    }

    // Also restarts a running or ringing timer.
    function start() {
        clear()
        let begin = Date.now()
        let total = timerStore.getTotalTime(id)
        timeLeft = total
        state = "running"
        tickCoordinator.subscribe(id, now => {
            timeLeft = total - Math.floor((now - begin) / 1e3)
            update()
        })
        timeout = setTimeout(ring, total * 1e3)
    }

    function stop() {
        clear()
        state = "stopped"
    }

    function ring() {
        clear()
        state = "alarm"
        // With the focus ring, even after a mouse click (a plain focus() has none
        // then). Blurred first, since focusing the button that already has the
        // focus (Start was clicked) changes nothing.
        clock.blur()
        clock.focus({ focusVisible: true })
        let sound = getAlarm(timer.sound, timerStore.data.allowedSounds)
        if (sound) {
            alarmTitle = sound.title
            stopAudio = playAlarm(new Audio(), sound)
        }
        // Stop the alarm after 2 minutes, with a sound or without one.
        autoStop = setTimeout(() => {
            stop()
            update()
        }, 12e4)
        update()
    }

    function toggle() {
        if (state === "stopped") start()
        else stop()
    }

    return <article>
        <header class="timer-title">
            <label for={`timerTitle${id}`} aria-label="Timer Title">&#9998;</label>
            <input id={`timerTitle${id}`} class="plain" onchange={(_, input) => save({ title: input.value })}
                value={timer.title} name="title" type="text" placeholder="Title" />
            <button class="plain" onclick={onDelete} aria-label="Delete timer">❌</button>
        </header>

        <button class="plain time" onclick={editTime} title="Edit time" hidden={showEntry()}
            ><span aria-hidden="true">&#9998;</span> {formatClock(state === "running" ? timeLeft : state === "alarm" ? 0 : total())}</button>
        <fieldset ref={timeEntry} class="nc-join time-entry" hidden={!showEntry()} onchange={setTime}
            onfocusin={() => editing = true} onfocusout={leaveTimeEntry}>
            <input ref={hours} value={formatTime(timer.hours)} name="hours" type="number" placeholder="h" />
            <input value={formatTime(timer.minutes)} name="minutes" type="number" placeholder="m" />
            <input value={formatTime(timer.seconds)} name="seconds" type="number" placeholder="s" />
        </fieldset>

        <div class="flex justify-between">
            <div class="flex">
                <button ref={clock} class="clock" onclick={toggle} style="width: 140px;"
                    title={state === "alarm" ? alarmTitle : "Click to stop."}
                    aria-label={state === "running" ? "Click to stop." : "Click to start."}
                >{state === "stopped" ? "Start" : "Stop"}</button>
                <button onclick={start} hidden={state === "stopped"} aria-label="Restart">&#8635;</button>
                <button onclick={() => showSettings = true} aria-label="Timer options">&#9881;</button>
            </div>
        </div>

        {showSettings &&
            <TimerSettings sound={timer.sound} onSound={sound => save({ sound })} onClose={() => showSettings = false} />}
    </article>
}
