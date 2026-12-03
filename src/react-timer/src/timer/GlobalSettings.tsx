import { use, useState } from "react"
import { Dialog } from "../components/Dialog"
import { soundOptions } from "../shared/sounds"
import { TimersDispatch } from "../timers"

// Every sound but Random, which picks from these.
let alarmSounds = soundOptions.slice(1).map(([value, text]) => ({ value, text }))

export function GlobalSettings({ allowedSounds }: { allowedSounds: string[] }) {
    let dispatch = use(TimersDispatch)
    let [open, setOpen] = useState(false)
    let allSelected = allowedSounds.length === alarmSounds.length

    let setAllowedSounds = (sounds: string[]) => dispatch({ type: "setAllowedSounds", sounds })

    // Kept in the order of the list, whatever order they're checked in.
    function toggle(value: string, checked: boolean) {
        setAllowedSounds(alarmSounds
            .map(sound => sound.value)
            .filter(v => v === value ? checked : allowedSounds.includes(v)))
    }

    return (
        <>
            <button onClick={() => setOpen(true)} aria-label="Options for all timers">&#9881;</button>
            {open && (
                <Dialog title="Options for All Timers" onClose={() => setOpen(false)}>
                    <h3>Allowed Sounds</h3>
                    <form>
                        <button type="button"
                            onClick={() => setAllowedSounds(allSelected ? [] : alarmSounds.map(sound => sound.value))}>
                            {allSelected ? "Deselect All" : "Select All"}
                        </button>
                        <hr />
                        {alarmSounds.map(({ value, text }) => (
                            <label key={value}>
                                <input type="checkbox" value={value} checked={allowedSounds.includes(value)}
                                    onChange={e => toggle(value, e.target.checked)} />
                                {text}
                            </label>
                        ))}
                    </form>
                </Dialog>
            )}
        </>
    )
}
