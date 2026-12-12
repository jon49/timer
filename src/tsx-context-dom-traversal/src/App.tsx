import { timerStore } from "./shared/data-store.ts"
import { downloadData, uploadData } from "./shared/data-transfer.ts"
import GlobalSettings from "./GlobalSettings.tsx"
import Timer from "./Timer.tsx"

export default function App() {
    let timerIds = timerStore.timerIds
    let showSettings = false

    function addTimer() {
        timerIds.push(timerStore.newTimer().id)
    }

    function removeTimer(id: number) {
        timerStore.deleteTimer(id)
        timerIds = timerIds.filter(x => x !== id)
    }

    return <>
        <header>
            <nav focusgroup="toolbar">
                <ul>
                    <li class="pb-0 pt-0">
                        <h1 class="m-0">
                            <img onclick={addTimer} class="pointer" src="images/timer.svg" alt="Timer Hourglass logo"
                                style="height: 2em; width: 1.56em;" />
                        </h1>
                    </li>
                </ul>
                <ul>
                    <li><button class="theme-toggle" aria-label="Toggle theme" title="Toggle theme"></button></li>
                    <li><button onclick={addTimer} focusgroupstart>Add Timer</button></li>
                    <li><button onclick={() => showSettings = true} aria-label="Options for all timers">&#9881;</button></li>
                    <li><button onclick={downloadData} aria-label="Download timer data" title="Download timer data">&#11015;</button></li>
                    <li><button onclick={uploadData} aria-label="Upload timer data" title="Upload timer data">&#11014;</button></li>
                </ul>
            </nav>
        </header>

        <main id="timer">
            <section class="grid timer-cards">
                {timerIds.map(id => <Timer key={id} id={id} onDelete={() => removeTimer(id)} />)}
            </section>
            {showSettings && <GlobalSettings onClose={() => showSettings = false} />}
        </main>

        <footer>
            <a href="https://github.com/jon49/timer/tree/master/src/tsx-context-dom-traversal">Source Code</a>
            <br />
            <small>Created with <a href="https://github.com/jon49/timer/tree/master/src/tsx-context-dom-traversal/compiler">a TSX context compiler</a> to
                {" "}<a href="https://github.com/jon49/timer/tree/master/src/_action">_action</a> templates</small>
            <br />
            <small><a href="credits.html">Credits</a></small>
        </footer>
    </>
}
