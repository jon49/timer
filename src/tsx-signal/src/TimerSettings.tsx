import { Component, signal } from "../compiler/runtime.ts"
import Dialog from "./Dialog.tsx"
import { soundOptions } from "./shared/sounds.ts"

const choices = [["default", "Default"], ...soundOptions]

interface Props {
    sound: string | null
    onSound: (sound: string | null) => void
    onClose: () => void
}

export default class TimerSettings extends Component<Props> {
    sound = signal(this.props.sound)
    changed(e: Event) {
        let value = (e.target as HTMLInputElement).value
        this.sound.value = value === "default" ? null : value
        this.props.onSound(this.sound.value)
    }

    render() {
        return <Dialog title="Options" form="timerSettingsForm" onClose={() => this.props.onClose()}>
            <fieldset onchange={this.changed}>
                <legend>Sound</legend>
                {choices.map(([value, label]) =>
                    <label><input type="radio" name="sound" value={value} checked={value === (this.sound.value ?? "default")} />{label}</label>)}
            </fieldset>
        </Dialog>
    }
}
