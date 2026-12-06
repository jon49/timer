import { timerStore } from "../shared/data-store"
import { downloadData, uploadData } from "../shared/data-transfer"
import { template } from "./dom"
import { openGlobalOptions } from "./global-options"
import { TimerCard } from "./timer-card"
import "./navigation"

document.body.append(template("page"))

let cards = document.querySelector("main > section")!
cards.append(...timerStore.timerIds.map(id => TimerCard.create(id)))

let actions: Record<string, () => void> = {
    addTimer: () => cards.append(TimerCard.create(timerStore.newTimer().id)),
    openOptions: openGlobalOptions,
    downloadData,
    uploadData,
}

document.querySelector("body > header")!.addEventListener("click", e => {
    let action = (e.target as Element).closest<HTMLElement>("[data-action]")?.dataset.action
    if (action) actions[action]()
})
