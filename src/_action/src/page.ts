// The page's header, main and footer, and the templates the timers and dialogs
// are cloned from. They're made here, not in index.html, so that every
// implementation starts from the same empty <body>.

// The markup without the whitespace between its tags (where it breaks the
// line), which would otherwise be text nodes the browser keeps: 17 in each
// card. A space on the line, as after the time's pencil, stays.
function compact(html: string) {
  return html.replace(/>\s*\n\s*</g, "><").trim()
}

function template(html: string) {
  let t = document.createElement("template")
  t.innerHTML = compact(html)
  return t
}

document.body.insertAdjacentHTML("afterbegin", compact(`
  <header>
    <nav>
      <ul>
        <li class="pb-0 pt-0">
          <h1 class="m-0">
            <img _click="addTimer" class="pointer" src="images/timer.svg" alt="Timer Hourglass logo"
              style="height: 2em; width: 1.56em;">
          </h1>
        </li>
      </ul>
      <ul>
        <li><button class="theme-toggle" aria-label="Toggle theme" title="Toggle theme"></button></li>
        <li><button _click="addTimer">Add Timer</button></li>
        <li><button _click="openAppSettings" aria-label="Options for all timers">&#9881;</button></li>
        <li><button _click="downloadData" aria-label="Download timer data" title="Download timer data">&#11015;</button></li>
        <li><button _click="uploadData" aria-label="Upload timer data" title="Upload timer data">&#11014;</button></li>
      </ul>
    </nav>
  </header>

  <main id="timer">
    <section id="timers" class="grid timer-cards"></section>
  </main>

  <footer>
    <a href="https://github.com/jon49/timer/tree/master/src/_action">Source Code</a>
    <br>
    <small>Created with <a href="https://github.com/jon49/timer/blob/master/src/_action/src/shared/_action.ts">_action attributes</a></small>
    <br>
    <small>Created with <a href="https://www.freesoundeffects.com/">Sounds</a>.</small>
  </footer>
`))

export let timers = document.getElementById("timers") as HTMLElement

export let timerTemplate = template(`
  <article data-root>
    <header class="timer-title">
      <label x="titleLabel" aria-label="Timer Title">&#9998;</label>
      <input x="title" _change="saveTitle" class="plain" name="title" type="text" placeholder="Title">
      <button _click="deleteTimer" class="plain" aria-label="Delete timer">❌</button>
    </header>
    <button x="timeButton" _click="editTime" class="plain time" title="Edit time"
      ><span aria-hidden="true">&#9998; </span>00:00:00</button>
    <fieldset x="timeEntry" _focusin="startEditing" _focusout="stopEditing" class="nc-join time-entry">
      <input _change="saveTime" name="hours" type="number" placeholder="h">
      <input _change="saveTime" name="minutes" type="number" placeholder="m">
      <input _change="saveTime" name="seconds" type="number" placeholder="s">
    </fieldset>
    <div class="flex justify-between">
      <div class="flex">
        <button x="clock" class="clock" _click="toggleTimerState" style="width: 140px;"
          title="Click to stop." aria-label="Click to start.">Start</button>
        <button x="restart" _click="start" hidden aria-label="Restart">&#8635;</button>
        <button _click="openSettings" aria-label="Timer options">&#9881;</button>
      </div>
    </div>
  </article>
`)

let dialogTemplates = template(`
  <dialog id="timerSettings" data-root>
    <article data-box>
      <header>
        <button form="timerSettingsForm" aria-label="Close" value="cancel" rel="prev"></button>
        <h2 class="inline">Options</h2>
      </header>
      <fieldset x="sounds" _change="saveSound">
        <legend>Sound</legend>
      </fieldset>
    </article>
    <form id="timerSettingsForm" method="dialog"></form>
  </dialog>
  <dialog id="appSettings" data-root>
    <article data-box>
      <header>
        <button form="appSettingsForm" aria-label="Close" value="cancel" rel="prev"></button>
        <h2 class="inline">Options for All Timers</h2>
      </header>
      <h3>Allowed Sounds</h3>
      <form x="allowedSounds" _change="saveAllowedSounds">
        <button type="button" x="toggle" _click="toggleSounds"></button>
        <hr>
      </form>
    </article>
    <form id="appSettingsForm" method="dialog"></form>
  </dialog>
`)

// A copy of the dialog with this id.
export function cloneDialog(id: string) {
  return dialogTemplates.content.getElementById(id)!.cloneNode(true) as HTMLDialogElement
}
