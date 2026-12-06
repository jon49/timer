import type { Life } from "../compiler/runtime.ts"
import { closeOnBackdrop } from "./dialog.ts"
import { soundOptions } from "./shared/sounds.ts"

const choices = [["default", "Default"], ...soundOptions]

interface Props {
    sound: string | null
    onSound: (sound: string | null) => void
    onClose: () => void
}

export default function TimerSettings(props: Props, { onMount }: Life) {
    let sound = props.sound
    let dialog!: HTMLDialogElement

    onMount(() => dialog.showModal())

    function changed(e: Event) {
        let value = (e.target as HTMLInputElement).value
        sound = value === "default" ? null : value
        props.onSound(sound)
    }

    return <dialog ref={dialog} onclick={closeOnBackdrop} onclose={props.onClose}>
        <article data-box>
            <header>
                <button form="timerSettingsForm" aria-label="Close" value="cancel" rel="prev"></button>
                <h2 class="inline">Options</h2>
            </header>
            <fieldset onchange={changed}>
                <legend>Sound</legend>
                {choices.map(([value, label]) =>
                    <label><input type="radio" name="sound" value={value} checked={value === (sound ?? "default")} />{label}</label>)}
            </fieldset>
        </article>
        <form id="timerSettingsForm" method="dialog"></form>
    </dialog>
}
