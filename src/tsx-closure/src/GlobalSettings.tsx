import type { Life } from "../compiler/runtime.ts"
import { closeOnBackdrop } from "./dialog.ts"
import { timerStore } from "./shared/data-store.ts"
import { soundOptions } from "./shared/sounds.ts"

const alarmSounds = soundOptions.slice(1)

export default function GlobalSettings(props: { onClose: () => void }, { onMount }: Life) {
    let allowed = timerStore.data.allowedSounds
    let dialog!: HTMLDialogElement

    onMount(() => dialog.showModal())

    function allSelected() {
        return allowed.length === alarmSounds.length
    }

    function setAllowed(sounds: string[]) {
        allowed = sounds
        timerStore.setAllowedSounds(sounds)
    }

    function toggleAll() {
        setAllowed(allSelected() ? [] : alarmSounds.map(([value]) => value))
    }

    function changed(_: Event, form: HTMLFormElement) {
        let checked = form.querySelectorAll<HTMLInputElement>("input[type=checkbox]:checked")
        setAllowed(Array.from(checked, x => x.value))
    }

    return <dialog ref={dialog} onclick={closeOnBackdrop} onclose={props.onClose}>
        <article data-box>
            <header>
                <button form="appSettingsForm" aria-label="Close" value="cancel" rel="prev"></button>
                <h2 class="inline">Options for All Timers</h2>
            </header>
            <h3>Allowed Sounds</h3>
            <form onchange={changed}>
                <button type="button" onclick={toggleAll}>{allSelected() ? "Deselect All" : "Select All"}</button>
                <hr />
                {alarmSounds.map(([value, label]) =>
                    <label><input type="checkbox" value={value} checked={allowed.includes(value)} />{label}</label>)}
            </form>
        </article>
        <form id="appSettingsForm" method="dialog"></form>
    </dialog>
}
