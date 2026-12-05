import { Component, signal } from "../compiler/runtime.ts"
import Dialog from "./Dialog.tsx"
import { timerStore } from "./shared/data-store.ts"
import { soundOptions } from "./shared/sounds.ts"

const alarmSounds = soundOptions.slice(1)

export default class GlobalSettings extends Component<{ onClose: () => void }> {
    allowed = signal(timerStore.data.allowedSounds)
    allSelected() {
        return this.allowed.value.length === alarmSounds.length
    }

    setAllowed(sounds: string[]) {
        this.allowed.value = sounds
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
        return <Dialog title="Options for All Timers" form="appSettingsForm" onClose={() => this.props.onClose()}>
            <h3>Allowed Sounds</h3>
            <form onchange={this.changed}>
                <button type="button" onclick={this.toggleAll}>{this.allSelected() ? "Deselect All" : "Select All"}</button>
                <hr />
                {alarmSounds.map(([value, label]) =>
                    <label><input type="checkbox" value={value} checked={this.allowed.value.includes(value)} />{label}</label>)}
            </form>
        </Dialog>
    }
}
