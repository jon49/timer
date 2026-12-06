// A copy of one of the page's <template>s (the ones index.astro renders), made
// in the document, so a custom element in it is upgraded at once.
export function template(name: string) {
    let t = document.getElementById(`${name}-template`) as HTMLTemplateElement
    return document.importNode(t.content, true)
}

// Shows the dialog in template `name` as a modal in `parent`, once `setup` has
// filled it in. Clicking the backdrop closes it; closing removes it.
export function openDialog(name: string, parent: Element, setup: (dialog: HTMLDialogElement) => void) {
    let dialog = template(name).firstElementChild as HTMLDialogElement
    setup(dialog)
    dialog.addEventListener("click", e => {
        if (!(e.target as Element).closest("[data-box]")) dialog.close()
    })
    dialog.addEventListener("close", () => dialog.remove())
    parent.append(dialog)
    dialog.showModal()
}
