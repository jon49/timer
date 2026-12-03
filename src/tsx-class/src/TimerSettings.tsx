import { Component } from "../compiler/runtime.ts"
import { closeOnBackdrop } from "./dialog.ts"
import { soundOptions } from "./shared/sounds.ts"

const choices = [["default", "Default"], ...soundOptions]

interface Props {
    sound: string | null
    onSound: (sound: string | null) => void
    onClose: () => void
}

export default class TimerSettings extends Component<Props> {
    sound = this.props.sound
    dialog!: HTMLDialogElement

    onMount() {
        this.dialog.showModal()
    }

    changed(e: Event) {
        let value = (e.target as HTMLInputElement).value
        this.sound = value === "default" ? null : value
        this.props.onSound(this.sound)
    }

    render() {
        return <dialog ref={this.dialog} onclick={closeOnBackdrop} onclose={() => this.props.onClose()}>
            <article data-box>
                <header>
                    <button form="timerSettingsForm" aria-label="Close" value="cancel" rel="prev"></button>
                    <h2 class="inline">Options</h2>
                </header>
                <fieldset onchange={this.changed}>
                    <legend>Sound</legend>
                    {choices.map(([value, label]) =>
                        <label><input type="radio" name="sound" value={value} checked={value === (this.sound ?? "default")} />{label}</label>)}
                </fieldset>
            </article>
            <form id="timerSettingsForm" method="dialog"></form>
        </dialog>
    }
}
