import { useEffect, useEffectEvent, useReducer, useRef } from "react"
import { timerStore } from "./shared/data-store"
import { downloadData, uploadData } from "./shared/data-transfer"
import { GlobalSettings } from "./timer/GlobalSettings"
import { Timer, type TimerHandle } from "./timer/Timer"
import { TimersDispatch, timersReducer } from "./timers"

export default function App() {
    let [data, dispatch] = useReducer(timersReducer, timerStore.data)
    // Each timer's handle, to move the focus between them with the arrow keys.
    let timers = useRef(new Map<number, TimerHandle>())

    // Save every change.
    useEffect(() => {
        timerStore.data = data
        timerStore.save()
    }, [data])

    function focusTimer(index: number) {
        let timer = data.timers[index]
        if (timer) timers.current.get(timer.id)?.focus()
    }

    // Left or right arrow pressed outside the timers (and outside a dialog or an
    // input) moves the focus to the first one. Keys inside a timer are its own
    // to handle, and every other key does what it always does.
    let onKeyDown = useEffectEvent((e: KeyboardEvent) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
        if (!(e.target instanceof HTMLElement) || e.target instanceof HTMLInputElement) return
        if (e.target.closest("main, dialog") || data.timers.length === 0) return
        e.preventDefault()
        focusTimer(0)
    })
    useEffect(() => {
        document.addEventListener("keydown", onKeyDown)
        return () => document.removeEventListener("keydown", onKeyDown)
    }, [])

    let addTimer = () => dispatch({ type: "add" })

    return (
        <TimersDispatch value={dispatch}>
            <header>
                <nav>
                    <ul>
                        <li className="pb-0 pt-0">
                            <h1 className="m-0">
                                <img onClick={addTimer} className="pointer" src="/images/timer.svg"
                                    alt="Timer Hourglass logo" style={{ height: "2em", width: "1.56em" }} />
                            </h1>
                        </li>
                    </ul>
                    <ul>
                        <li><button className="theme-toggle" aria-label="Toggle theme" title="Toggle theme"></button></li>
                        <li><button onClick={addTimer}>Add Timer</button></li>
                        <li><GlobalSettings allowedSounds={data.allowedSounds} /></li>
                        <li>
                            <button onClick={downloadData} aria-label="Download timer data" title="Download timer data">&#11015;</button>
                        </li>
                        <li>
                            <button onClick={uploadData} aria-label="Upload timer data" title="Upload timer data">&#11014;</button>
                        </li>
                    </ul>
                </nav>
            </header>

            <main id="timer">
                <section className="grid timer-cards">
                    {data.timers.map((timer, index) => (
                        <Timer
                            key={timer.id}
                            ref={handle => {
                                if (handle) timers.current.set(timer.id, handle)
                                return () => { timers.current.delete(timer.id) }
                            }}
                            timer={timer}
                            allowedSounds={data.allowedSounds}
                            onNavigate={step => focusTimer(index + step)} />
                    ))}
                </section>
            </main>

            <footer>
                <a href="https://github.com/jon49/timer/tree/master/src/react-timer">Source Code</a>
                <br />
                <small>Created with <a href="https://react.dev/">React</a></small>
                <br />
                <small>Created with <a href="https://www.freesoundeffects.com/">Sounds</a>.</small>
            </footer>
        </TimersDispatch>
    )
}
