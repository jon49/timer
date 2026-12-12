import { useEffect, useReducer } from "react"
import { timerStore } from "./shared/data-store"
import { downloadData, uploadData } from "./shared/data-transfer"
import { GlobalSettings } from "./timer/GlobalSettings"
import { Timer } from "./timer/Timer"
import { TimersDispatch, timersReducer } from "./timers"

export default function App() {
    let [data, dispatch] = useReducer(timersReducer, timerStore.data)

    // Save every change.
    useEffect(() => {
        timerStore.data = data
        timerStore.save()
    }, [data])

    let addTimer = () => dispatch({ type: "add" })

    return (
        <TimersDispatch value={dispatch}>
            <header>
                <nav focusgroup="toolbar">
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
                        <li><button onClick={addTimer} focusgroupstart="">Add Timer</button></li>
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
                    {data.timers.map(timer => (
                        <Timer key={timer.id} timer={timer} allowedSounds={data.allowedSounds} />
                    ))}
                </section>
            </main>

            <footer>
                <a href="https://github.com/jon49/timer/tree/master/src/react-timer">Source Code</a>
                <br />
                <small>Created with <a href="https://react.dev/">React</a></small>
                <br />
                <small><a href="credits.html">Credits</a></small>
            </footer>
        </TimersDispatch>
    )
}
