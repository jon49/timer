import { Dialog } from "../components/Dialog"
import { soundOptions } from "../shared/sounds"

let choices = [["default", "Default"], ...soundOptions]

export function TimerSettings({ sound, onSoundChange, onClose }: {
    sound: string | null
    onSoundChange: (sound: string | null) => void
    onClose: () => void
}) {
    return (
        <Dialog title="Options" onClose={onClose}>
            <fieldset>
                <legend>Sound</legend>
                {choices.map(([value, text]) => (
                    <label key={value}>
                        <input type="radio" name="sound" value={value} checked={value === (sound ?? "default")}
                            onChange={() => onSoundChange(value === "default" ? null : value)} />
                        {text}
                    </label>
                ))}
            </fieldset>
        </Dialog>
    )
}
