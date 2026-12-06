// Puts views into the page. Each function renders only what one kind of change
// touches, by setting `innerHTML`/`outerHTML` on it.
//
// A view is an async generator, so a render finishes a few microtasks after
// the change that asked for it. Renders run one after another, so a later one
// never lands under an earlier one, and each returns when it's done: code that
// needs the new markup (to focus it) awaits it.
import { runs, showsTimeEntry } from "./state"
import { allowedSoundsView, clockView, dialogView, timersView, timeView, timerView, type Html } from "./views"

let $ = (id: string) => document.getElementById(id)

let rendering = Promise.resolve()

async function text(view: Html) {
    let s = ""
    for await (let x of view) s += x
    return s
}

function run(work: () => Promise<void>) {
    return rendering = rendering.then(work).catch(x => console.error(x))
}

// lib/_action.lifecycle.ts's "the DOM changed" signal: disconnects the `_load` components
// that left and runs the new ones.
let changed = () => document.dispatchEvent(new CustomEvent("hz:completed"))

// Replaces the element with this id (or its contents). If the focus was in
// what got replaced, it goes to the new element with the same id. The element
// is looked up once the markup is ready, since an earlier render may have
// replaced it.
function swap(id: string, view: Html, where: "outerHTML" | "innerHTML") {
    return run(async () => {
        let html = await text(view)
        let el = $(id)
        if (!el) return
        let focused = document.activeElement
        el[where] = html
        if (focused && !focused.isConnected && focused.id) $(focused.id)?.focus()
        changed()
    })
}

// Every timer, once at startup.
export function renderTimers() {
    return swap("timers", timersView(), "innerHTML")
}

// A timer's clock and time, after it starts, stops or rings.
export function renderClock(id: number) {
    swap(`clock-${id}`, clockView(id), "outerHTML")
    run(async () => {
        let restart = $(`restart-${id}`)
        if (restart) restart.hidden = !runs.has(id)
    })
    return renderTime(id)
}

// A timer's time, after it changes or its inputs show or hide. The inputs are
// only shown or hidden, so the one being typed in stays as it is.
export function renderTime(id: number) {
    swap(`time-${id}`, timeView(id), "outerHTML")
    return run(async () => {
        let entry = $(`time-entry-${id}`)
        if (entry) entry.hidden = !showsTimeEntry(id)
    })
}

// A new timer's card, added after the others.
export function appendTimer(id: number) {
    let view = timerView(id)
    return run(async () => {
        let html = await text(view)
        $("timers")?.insertAdjacentHTML("beforeend", html)
    })
}

export function removeTimer(id: number) {
    return run(async () => $(`timer-${id}`)?.remove())
}

// The dialog, when it opens or closes.
export function renderDialog() {
    return swap("dialog", dialogView(), "innerHTML")
}

// The checkboxes and the Select All button in the global options.
export function renderAllowedSounds() {
    return swap("allowed-sounds", allowedSoundsView(), "innerHTML")
}
