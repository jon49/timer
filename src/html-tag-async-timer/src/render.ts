// Puts views into the page. Each function renders only what one kind of change
// touches, by replacing it or its contents.
//
// A view is an async generator, so a render finishes a few microtasks after
// the change that asked for it. Renders run one after another, so a later one
// never lands under an earlier one, and each returns when it's done: code that
// needs the new markup (to focus it) awaits it.
import { runs, showsTimeEntry } from "./state"
import { allowedSoundsView, clockView, dialogView, timersView, timeView, timerView, type Html } from "./views"

let $ = (id: string) => document.getElementById(id)

// A timer's card, and the element in it that matches `selector`.
let cardOf = (id: number) => $(`timer-${id}`)
let inCard = (id: number, selector: string) => cardOf(id)?.querySelector<HTMLElement>(selector)

let rendering = Promise.resolve()

async function text(view: Html) {
    let s = ""
    for await (let x of view) s += x
    return s
}

function run(work: () => Promise<void>) {
    return rendering = rendering.then(work).catch(x => console.error(x))
}

// Replaces the element `find` gives (or its contents) with the view. If the
// focus was in what got replaced, it goes to the element in the same place in
// the new markup, so a control that's re-rendered needs no id. Then
// lib/_action.lifecycle.ts disconnects the `_load` components that left and
// runs the new ones, which it looks for only in the new markup. The element is
// looked up once the markup is ready, since an earlier render may have
// replaced it.
function swap(find: () => Element | null | undefined, view: Html, where: "outerHTML" | "innerHTML") {
    return run(async () => {
        let html = await text(view)
        let el = find()
        if (!el) return
        let scope = where === "outerHTML" ? el.parentElement! : el
        let focused = document.activeElement
        let at = focused && scope.contains(focused) ? [...scope.querySelectorAll("*")].indexOf(focused) : -1
        let root = el
        if (where === "outerHTML") {
            el.insertAdjacentHTML("afterend", html)
            root = el.nextElementSibling!
            el.remove()
        } else {
            el.innerHTML = html
        }
        if (at >= 0) (scope.querySelectorAll("*")[at] as HTMLElement | undefined)?.focus()
        document.dispatchEvent(new CustomEvent("hz:completed", { detail: root }))
    })
}

// Every timer, once at startup.
export function renderTimers() {
    return swap(() => $("timers"), timersView(), "innerHTML")
}

// A timer's clock and time, after it starts, stops or rings.
export function renderClock(id: number) {
    swap(() => inCard(id, ".clock"), clockView(id), "outerHTML")
    run(async () => {
        let restart = inCard(id, "[aria-label=Restart]")
        if (restart) restart.hidden = !runs.has(id)
    })
    return renderTime(id)
}

// A timer's time, after it changes or its inputs show or hide. The inputs are
// only shown or hidden, so the one being typed in stays as it is.
export function renderTime(id: number) {
    swap(() => inCard(id, ".time"), timeView(id), "outerHTML")
    return run(async () => {
        let entry = inCard(id, ".time-entry")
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
    return run(async () => cardOf(id)?.remove())
}

// The dialog, when it opens or closes.
export function renderDialog() {
    return swap(() => $("dialog"), dialogView(), "innerHTML")
}

// The checkboxes and the Select All button in the global options.
export function renderAllowedSounds() {
    return swap(() => $("allowed-sounds"), allowedSoundsView(), "innerHTML")
}
