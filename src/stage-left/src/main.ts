// Custom elements rendered with stage-left templates: `#=name` marks a node
// to reach with getNodes(), and `#attr=key` (or `#text=key`) is set from
// `key` on update(). A `data-action` attribute names the method a click or
// change on that element calls.
import "./page"
import html from "./lib/stage-left.js"
import { formatClock, getAlarm, playAlarm } from "./shared/alarm"
import { timerStore } from "./shared/data-store"
import { downloadData, uploadData } from "./shared/data-transfer"
import { soundOptions } from "./shared/sounds"
import { tickCoordinator } from "./shared/tick-coordinator"
import { formatTime, type TimerState } from "./shared/utils"
import "./timer-navigation"

let alarmSounds = soundOptions.slice(1)
let limits = { hours: 23, minutes: 59, seconds: 59 }

class App extends HTMLElement {

    $timers: HTMLElement

    constructor() {
        super()
        let template = appTemplate()
        this.$timers = (template.getNodes(["timers"]) as any).timers as HTMLElement
        this.$timers.append(...timerStore.data.timers.map(timer => new Timer(timer.id)))
        this.append(template.root)

        // The header lives outside <x-app>, so listen on the document.
        for (let event of ["click", "change"]) {
            document.addEventListener(event, this)
        }
    }

    handleEvent(event: Event) {
        handleEvent(this, event)
    }

    addTimer() {
        this.$timers.append(new Timer(timerStore.newTimer().id))
    }

    downloadData() {
        downloadData()
    }

    uploadData() {
        uploadData()
    }

    openAppSettings() {
        let template = allowedSoundsTemplate()
        let root = template.root as HTMLDialogElement
        let checkboxes = Array.from(root.querySelectorAll<HTMLInputElement>("input[type=checkbox]"))
        let show = () => {
            let allowed = timerStore.data.allowedSounds
            for (let box of checkboxes) box.checked = allowed.includes(box.value)
            template.update({ toggle: allowed.length === alarmSounds.length ? "Deselect All" : "Select All" })
        }
        show()
        Object.assign(this, {
            saveAllowedSounds() {
                timerStore.setAllowedSounds(checkboxes.filter(x => x.checked).map(x => x.value))
                show()
            },
            toggleSounds() {
                let all = timerStore.data.allowedSounds.length === alarmSounds.length
                timerStore.setAllowedSounds(all ? [] : alarmSounds.map(([value]) => value))
                show()
            },
        })
        showDialog(root, this)
    }
}

const appTemplate = html<{ timers: HTMLElement }>`<section #=timers class="grid timer-cards"></section>`

const allowedSoundsTemplate = html<{ toggle: string }>`
<dialog>
    <article data-box>
        <header>
            <button form=modalClose aria-label=Close value=cancel rel=prev></button>
            <h2 class=inline>Options for All Timers</h2>
        </header>
        <h3>Allowed Sounds</h3>
        <form>
            <button type=button #text=toggle data-action=toggleSounds></button>
            <hr>
            ${alarmSounds.map(([value, text]) => `
            <label>
                <input type=checkbox data-action=saveAllowedSounds value="${value}">
                ${text}
            </label>`).join("")}
        </form>
    </article>
    <form id=modalClose class=inline method=dialog></form>
</dialog>`

const timerSettingsTemplate = html`
<dialog>
    <article data-box>
        <header>
            <button form=modalClose aria-label=Close value=cancel rel=prev></button>
            <h2 class=inline>Options</h2>
        </header>
        <fieldset>
            <legend>Sound</legend>
            ${[["default", "Default"], ...soundOptions].map(([value, text]) => `
            <label>
                <input type=radio name=sound data-action=saveSound value="${value}">
                ${text}
            </label>`).join("")}
        </fieldset>
    </article>
    <form id=modalClose method=dialog></form>
</dialog>`

interface TimerTemplate {
    titleId: string
    title: string
    time: string
    hours: string
    minutes: string
    seconds: string
    clock: string
    clockTitle: string
    clockLabel: string
    titleEl: HTMLInputElement
    timeButtonEl: HTMLButtonElement
    timeEntryEl: HTMLFieldSetElement
    hoursEl: HTMLInputElement
    minutesEl: HTMLInputElement
    secondsEl: HTMLInputElement
    clockEl: HTMLButtonElement
    restartEl: HTMLButtonElement
}

const timerTemplate = html<TimerTemplate>`
<article>
    <header class=timer-title>
        <label #for=titleId aria-label="Timer Title">&#9998;</label>
        <input #=titleEl #id=titleId #value=title data-action=saveTitle class=plain name=title type=text placeholder=Title>
        <button data-action=deleteTimer class=plain aria-label="Delete timer">❌</button>
    </header>
    <button #=timeButtonEl data-action=editTime class="plain time" title="Edit time"
        ><span aria-hidden=true>&#9998;</span> <span>#time</span></button>
    <fieldset #=timeEntryEl class="nc-join time-entry">
        <input #=hoursEl #value=hours data-action=saveTime name=hours type=number placeholder=h>
        <input #=minutesEl #value=minutes data-action=saveTime name=minutes type=number placeholder=m>
        <input #=secondsEl #value=seconds data-action=saveTime name=seconds type=number placeholder=s>
    </fieldset>
    <div class="flex justify-between">
        <div class=flex>
            <button #=clockEl #title=clockTitle #aria-label=clockLabel class=clock data-action=toggleTimerState style="width: 140px;">#clock</button>
            <button #=restartEl data-action=start aria-label=Restart>&#8635;</button>
            <button data-action=openSettings aria-label="Timer options">&#9881;</button>
        </div>
    </div>
</article>`

class Timer extends HTMLElement {
    id_: number
    template: ReturnType<typeof timerTemplate>
    node: Pick<TimerTemplate, "titleEl" | "timeButtonEl" | "timeEntryEl" | "hoursEl" | "clockEl" | "restartEl">
    state: TimerState = "stopped"
    editing = false
    startedAt = 0
    totalTime = 0
    clockTimeoutId: number | undefined
    alarmTimeoutId: number | undefined
    stopAudio = () => { }

    constructor(id: number) {
        super()
        this.id_ = id
        let timer = timerStore.getTimer(id)
        let template = this.template = timerTemplate({
            titleId: `timerTitle${id}`,
            title: timer.title,
            hours: formatTime(timer.hours),
            minutes: formatTime(timer.minutes),
            seconds: formatTime(timer.seconds),
        })
        let node = this.node = template.getNodes(["titleEl", "timeButtonEl", "timeEntryEl", "hoursEl", "clockEl", "restartEl"]) as any
        this.appendChild(template.root)
        this.addEventListener("click", this)
        this.addEventListener("change", this)
        node.timeEntryEl.addEventListener("focusin", () => this.editing = true)
        node.timeEntryEl.addEventListener("focusout", (e: FocusEvent) => {
            if (node.timeEntryEl.contains(e.relatedTarget as Node | null)) return
            this.editing = false
            this.showTime()
        })
        this.showTime()
        this.stop()
    }

    handleEvent(event: Event) {
        handleEvent(this, event)
    }

    get timer() {
        return timerStore.getTimer(this.id_)
    }

    update(patch: Partial<ReturnType<typeof timerStore.getTimer>>) {
        timerStore.updateTimer({ ...this.timer, ...patch })
    }

    saveTitle() {
        this.update({ title: this.node.titleEl.value })
    }

    saveTime(event: Event) {
        let input = event.target as HTMLInputElement
        let name = input.name as keyof typeof limits
        let value = +input.value
        if (Number.isInteger(value) && value >= 0 && value <= limits[name]) {
            this.update({ [name]: value })
        }
        input.value = formatTime(this.timer[name])
        // A running timer keeps going; the new time is for its next start.
        this.showTime()
    }

    // The time's inputs show while it's being edited, and while it's zero (as a
    // new timer's is), since there's nothing to show then.
    showTime() {
        let total = timerStore.getTotalTime(this.id_)
        let entry = this.editing || total === 0
        this.template.update({ time: this.timeText() })
        this.node.timeButtonEl.hidden = entry
        this.node.timeEntryEl.hidden = !entry
    }

    // The countdown while running, 00:00:00 while ringing, else the set time.
    timeText() {
        if (this.state === "running") return formatClock(this.totalTime - (Math.floor(Date.now() / 1e3) - this.startedAt))
        return formatClock(this.state === "alarm" ? 0 : timerStore.getTotalTime(this.id_))
    }

    editTime() {
        this.editing = true
        this.showTime()
        this.node.hoursEl.focus()
    }

    toggleTimerState() {
        if (this.state === "stopped") {
            this.start()
        } else {
            this.stop()
        }
    }

    // Also restarts a running or ringing timer.
    start() {
        this.clear()
        this.state = "running"
        this.startedAt = Math.floor(Date.now() / 1e3)
        this.totalTime = timerStore.getTotalTime(this.id_)
        this.template.update({ clock: "Stop", clockTitle: "Click to stop.", clockLabel: "Click to stop." })
        this.node.restartEl.hidden = false
        this.showTime()
        tickCoordinator.subscribe(this.id_, now =>
            this.template.update({ time: formatClock(this.totalTime - (now - this.startedAt)) }))
        this.clockTimeoutId = setTimeout(() => this.startAlarm(), this.totalTime * 1e3)
    }

    stop() {
        this.clear()
        this.state = "stopped"
        this.template.update({ clock: "Start", clockTitle: "Click to stop.", clockLabel: "Click to start." })
        this.node.restartEl.hidden = true
        this.showTime()
    }

    clear() {
        tickCoordinator.unsubscribe(this.id_)
        clearTimeout(this.clockTimeoutId)
        clearTimeout(this.alarmTimeoutId)
        this.stopAudio()
        this.stopAudio = () => { }
    }

    startAlarm() {
        this.clear()
        this.state = "alarm"
        this.template.update({ clock: "Stop", clockLabel: "Click to start." })
        // With the focus ring, even after a mouse click (a plain focus() has none
        // then). Blurred first, since focusing the button that already has the
        // focus (Start was clicked) changes nothing.
        this.node.clockEl.blur()
        this.node.clockEl.focus({ focusVisible: true })
        this.showTime()
        let sound = getAlarm(this.timer.sound, timerStore.data.allowedSounds)
        if (!sound) return
        this.template.update({ clockTitle: sound.title })
        this.stopAudio = playAlarm(new Audio(), sound)
        // Stop the alarm after 2 minutes.
        this.alarmTimeoutId = setTimeout(() => this.stop(), 12e4)
    }

    deleteTimer() {
        this.clear()
        timerStore.deleteTimer(this.id_)
        this.remove()
    }

    openSettings() {
        let dialog = timerSettingsTemplate().root as HTMLDialogElement
        let sound = this.timer.sound ?? "default"
        for (let radio of dialog.querySelectorAll<HTMLInputElement>("input[type=radio]")) {
            radio.checked = radio.value === sound
        }
        showDialog(dialog, this)
    }

    saveSound(event: Event) {
        let value = (event.target as HTMLInputElement).value
        this.update({ sound: value === "default" ? null : value })
    }
}

customElements.define("x-app", App)
customElements.define("x-timer", Timer)

document.getElementById("timer")?.append(new App())

// Shows a <dialog> as a modal, sending its clicks and changes to `owner`.
// Clicking the backdrop closes it; closing removes it.
function showDialog(dialog: HTMLDialogElement, owner: HTMLElement) {
    let handler = (event: Event) => handleEvent(owner, event)
    dialog.addEventListener("change", handler)
    dialog.addEventListener("click", event => {
        if (!(event.target as HTMLElement).closest("[data-box]")) {
            dialog.close()
        } else {
            handler(event)
        }
    })
    dialog.addEventListener("close", () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
}

function handleEvent(context: HTMLElement, event: Event) {
    let target = event.target
    if (!(target instanceof HTMLElement)) return
    let action = target.dataset.action
    if (!action) return
    event.stopPropagation()
    // @ts-ignore
    if (context[action] instanceof Function) {
        // @ts-ignore
        context[action](event)
    } else {
        console.error(`Action ${action} not implemented.`)
    }
}
