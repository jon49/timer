// Moving between timers is the browser's: the header's buttons and each card
// are a focusgroup (see the markup and main.css), so Tab goes from group to
// group and the arrows move within one.

document.body.addEventListener("keydown", e => {
    if (e.target instanceof HTMLInputElement) leaveTimeEntry(e, e.target)
})

// Enter or Escape in a time's inputs is done editing: the focus leaves them,
// so the change saves and the time shows again. Enter moves it on to the
// card's clock; Escape leaves nothing focused.
function leaveTimeEntry(e: KeyboardEvent, input: HTMLInputElement) {
    if (e.key !== "Enter" && e.key !== "Escape") return
    let entry = input.closest(".time-entry")
    if (!entry) return
    e.preventDefault()
    if (e.key === "Escape") input.blur()
    else entry.parentElement?.querySelector<HTMLButtonElement>("button.clock")?.focus()
}
