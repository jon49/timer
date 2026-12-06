import { timerStore } from "../shared/data-store"
import { soundOptions } from "../shared/sounds"
import { openDialog } from "./dom"

const alarmIds = soundOptions.slice(1).map(([value]) => value)

export function openGlobalOptions() {
    openDialog("global-options", document.querySelector("main")!, dialog => {
        let form = dialog.querySelector("form")!
        let toggle = form.querySelector("button")!
        let boxes = Array.from(form.querySelectorAll("input"))
        let allSelected = () => timerStore.data.allowedSounds.length === alarmIds.length
        let show = () => {
            let allowed = timerStore.data.allowedSounds
            for (let box of boxes) box.checked = allowed.includes(box.value)
            toggle.textContent = allSelected() ? "Deselect All" : "Select All"
        }
        let save = (allowed: string[]) => {
            timerStore.setAllowedSounds(allowed)
            show()
        }
        form.addEventListener("change", () => save(boxes.filter(x => x.checked).map(x => x.value)))
        toggle.addEventListener("click", () => save(allSelected() ? [] : alarmIds))
        show()
    })
}
