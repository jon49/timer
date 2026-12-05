// A click on a dialog's backdrop (outside its [data-box] content) closes it.
export function closeOnBackdrop(e: Event) {
    let target = e.target as Element
    if (target.closest("[data-box]")) return
    target.closest("dialog")?.close()
}
