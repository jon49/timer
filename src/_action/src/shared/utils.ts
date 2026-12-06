export type TimerState = "stopped" | "running" | "alarm"

export function formatTime(time: number, defaultValue = "") {
    if (!time) return defaultValue
    return ("" + time).padStart(2, "0")
}

// The elements in `fragment` with an `x` attribute, by that name. The
// attribute is removed, so the page doesn't keep it.
export function getXElements<T>(fragment: Element) {
    let o: any = {}
    for (let el of fragment.querySelectorAll(`[x]`)) {
        o[el.getAttribute("x") || ""] = el
        el.removeAttribute("x")
    }
    return o as T
}

// Shows a cloned dialog as a modal, with `app` handling its actions. Clicking
// the backdrop (outside the [data-box] content) closes it; closing removes it.
export function showDialog(dialog: HTMLDialogElement, app: object) {
    dialog.app = app
    dialog.addEventListener("click", e => {
        if ((e.target as HTMLElement).closest("[data-box]")) return
        dialog.close()
    })
    dialog.addEventListener("close", () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
}
