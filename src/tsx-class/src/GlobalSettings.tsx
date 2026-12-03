import { Component } from "../compiler/runtime.ts"
import { closeOnBackdrop } from "./dialog.ts"
import { timerStore } from "./shared/data-store.ts"
import { soundOptions } from "./shared/sounds.ts"

const alarmSounds = soundOptions.slice(1)

export default class GlobalSettings extends Component<{ onClose: () => void }> {
    allowed = timerStore.data.allowedSounds
    dialog!: HTMLDialogElement

    onMount() {
        this.dialog.showModal()
    }

    allSelected() {
        return this.allowed.length === alarmSounds.length
    }

    setAllowed(sounds: string[]) {
        this.allowed = sounds
        timerStore.setAllowedSounds(sounds)
    }

    toggleAll() {
        this.setAllowed(this.allSelected() ? [] : alarmSounds.map(([value]) => value))
    }

    changed(_: Event, form: HTMLFormElement) {
        let checked = form.querySelectorAll<HTMLInputElement>("input[type=checkbox]:checked")
        this.setAllowed(Array.from(checked, x => x.value))
    }

    render() {
        return <dialog ref={this.dialog} onclick={closeOnBackdrop} onclose={() => this.props.onClose()}>
            <article data-box>
                <header>
                    <button form="appSettingsForm" aria-label="Close" value="cancel" rel="prev"></button>
                    <h2 class="inline">Options for All Timers</h2>
                </header>
                <h3>Allowed Sounds</h3>
                <form onchange={this.changed}>
                    <button type="button" onclick={this.toggleAll}>{this.allSelected() ? "Deselect All" : "Select All"}</button>
                    <hr />
                    {alarmSounds.map(([value, label]) =>
                        <label><input type="checkbox" value={value} checked={this.allowed.includes(value)} />{label}</label>)}
                </form>
            </article>
            <form id="appSettingsForm" method="dialog"></form>
        </dialog>
    }
}
