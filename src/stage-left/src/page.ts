// The page's header, main and footer. They're made here, not in index.html,
// so that every implementation starts from the same empty <body>.

document.body.insertAdjacentHTML("afterbegin", `
    <header>
        <nav>
            <ul>
                <li class="pb-0 pt-0">
                    <h1 class="m-0"><img data-action=addTimer class="pointer" src="images/timer.svg"
                            alt="Timer Hourglass logo" style="height: 2em; width: 1.56em;"></h1>
                </li>
            </ul>
            <ul>
                <li><button class="theme-toggle" aria-label="Toggle theme" title="Toggle theme"></button></li>
                <li><button data-action=addTimer>Add Timer</button></li>
                <li><button data-action=openAppSettings aria-label="Options for all timers">&#9881;</button></li>
                <li><button data-action=downloadData aria-label="Download timer data" title="Download timer data">&#11015;</button></li>
                <li><button data-action=uploadData aria-label="Upload timer data" title="Upload timer data">&#11014;</button></li>
            </ul>
        </nav>
    </header>

    <main id="timer"></main>

    <footer>
        <a href="https://github.com/jon49/timer/tree/master/src/stage-left">Source Code</a>
        <br><small>Created with <a href="https://github.com/jon49/timer/blob/master/src/stage-left/src/lib/stage-left.ts">stage-left</a> and <a href="https://developer.mozilla.org/en-US/docs/Web/API/Web_components">Custom
                Elements</a>.</small>
        <br><small>Created with <a href="https://www.freesoundeffects.com/">Sounds</a>.</small>
    </footer>
`)
