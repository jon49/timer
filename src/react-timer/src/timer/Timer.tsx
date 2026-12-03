import { type KeyboardEvent, type Ref, use, useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { formatClock, getAlarm, playAlarm } from "../shared/alarm"
import type { TimerData } from "../shared/types"
import { TimersDispatch, totalSeconds } from "../timers"
import { TimeInput } from "./TimeInput"
import { TimerSettings } from "./TimerSettings"
import { useSecondsLeft } from "./useSecondsLeft"

// A timer is stopped, counting down from the time it had when it started, or
// ringing with the sound it picked when the time ran out.
export type Run =
    | { status: "stopped" }
    | { status: "running", seconds: number, startedAt: number }
    | { status: "alarm", sound: { url: string, title: string } | undefined }

export type TimerHandle = { focus(): void }

let stopped: Run = { status: "stopped" }

export function Timer({ ref, timer, allowedSounds, onNavigate }: {
    ref?: Ref<TimerHandle>
    timer: TimerData
    allowedSounds: string[]
    onNavigate: (step: -1 | 1) => void
}) {
    let dispatch = use(TimersDispatch)
    let [run, setRun] = useState<Run>(stopped)
    let [editing, setEditing] = useState(false)
    let [settingsOpen, setSettingsOpen] = useState(false)
    let secondsLeft = useSecondsLeft(timer.id, run)
    let clock = useRef<HTMLButtonElement>(null)
    let hours = useRef<HTMLInputElement>(null)

    useImperativeHandle(ref, () => ({ focus: () => clock.current?.focus() }), [])

    let total = totalSeconds(timer)
    let update = (patch: Partial<TimerData>) => dispatch({ type: "update", id: timer.id, patch })
    // Starting again restarts. A time edited while running is for the next start.
    let start = () => setRun({ status: "running", seconds: total, startedAt: Date.now() })
    let stop = () => setRun(stopped)

    // Ring when the time runs out. A restart is a new `run`, which starts this over.
    let ring = useEffectEvent(() => setRun({ status: "alarm", sound: getAlarm(timer.sound, allowedSounds) }))
    useEffect(() => {
        if (run.status !== "running") return
        let timeout = setTimeout(() => ring(), run.seconds * 1e3)
        return () => clearTimeout(timeout)
    }, [run])

    // While ringing: focus Stop, play the sound, and stop by itself after 2 minutes.
    useEffect(() => {
        if (run.status !== "alarm") return
        // With the focus ring, even after a mouse click (a plain focus() has none
        // then). Blurred first, since focusing the button that already has the
        // focus (Start was clicked) changes nothing.
        clock.current?.blur()
        clock.current?.focus({ focusVisible: true })
        let stopSound = run.sound && playAlarm(new Audio(), run.sound)
        let autoStop = setTimeout(() => setRun(stopped), 12e4)
        return () => {
            clearTimeout(autoStop)
            stopSound?.()
        }
    }, [run])

    // The time's inputs show while it's being edited, and while it's zero (as a
    // new timer's is), since there's nothing to show then.
    let showEntry = editing || total === 0

    function editTime() {
        // The inputs have to be showing before one can take the focus.
        flushSync(() => setEditing(true))
        hours.current?.focus()
    }

    // Enter or Escape is done editing: the focus leaves the inputs, which saves
    // the change and shows the time again. Enter moves it on to the clock;
    // Escape leaves nothing focused.
    function leaveTimeEntry(e: KeyboardEvent<HTMLFieldSetElement>) {
        if (e.key !== "Enter" && e.key !== "Escape") return
        e.preventDefault()
        if (e.key === "Enter") clock.current?.focus()
        else if (e.target instanceof HTMLElement) e.target.blur()
    }

    // Left and right arrows move to the next timer's clock, except in an input.
    function navigate(e: KeyboardEvent<HTMLElement>) {
        if (e.target instanceof HTMLInputElement) return
        let step: -1 | 1 | null = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : null
        if (!step) return
        e.preventDefault()
        onNavigate(step)
    }

    return (
        <article onKeyDown={navigate}>
            <header className="timer-title">
                <label htmlFor={`timerTitle${timer.id}`} aria-label="Timer Title">&#9998;</label>
                <input id={`timerTitle${timer.id}`} className="plain" name="title" type="text" placeholder="Title"
                    value={timer.title} onChange={e => update({ title: e.target.value })} />
                <button className="plain" onClick={() => dispatch({ type: "delete", id: timer.id })}
                    aria-label="Delete timer">❌</button>
            </header>

            <button className="plain time" onClick={editTime} title="Edit time" hidden={showEntry}>
                <span aria-hidden="true">&#9998;</span> {formatClock(
                    run.status === "running" ? secondsLeft : run.status === "alarm" ? 0 : total)}
            </button>
            <fieldset className="nc-join time-entry" hidden={!showEntry}
                onFocus={() => setEditing(true)}
                onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setEditing(false) }}
                onKeyDown={leaveTimeEntry}>
                <TimeInput ref={hours} name="hours" max={23} value={timer.hours} onCommit={hours => update({ hours })} />
                <TimeInput name="minutes" max={59} value={timer.minutes} onCommit={minutes => update({ minutes })} />
                <TimeInput name="seconds" max={59} value={timer.seconds} onCommit={seconds => update({ seconds })} />
            </fieldset>

            <div className="flex justify-between">
                <div className="flex">
                    <button
                        ref={clock}
                        className="clock"
                        onClick={run.status === "stopped" ? start : stop}
                        style={{ width: "140px" }}
                        title={run.status === "alarm" ? run.sound?.title ?? "" : "Click to stop."}
                        aria-label={run.status === "running" ? "Click to stop." : "Click to start."}>
                        {run.status === "stopped" ? "Start" : "Stop"}
                    </button>
                    <button onClick={start} hidden={run.status === "stopped"} aria-label="Restart">&#8635;</button>
                    <button onClick={() => setSettingsOpen(true)} aria-label="Timer options">&#9881;</button>
                </div>
                {settingsOpen && (
                    <TimerSettings sound={timer.sound} onSoundChange={sound => update({ sound })}
                        onClose={() => setSettingsOpen(false)} />
                )}
            </div>
        </article>
    )
}
