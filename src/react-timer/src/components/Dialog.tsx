import { type ReactNode, useEffect, useRef } from "react"

/**
 * A modal `<dialog>`, open while it's rendered. `onClose` runs when the user
 * closes it: with Close, Escape, or a click on the backdrop.
 */
export function Dialog({ title, onClose, children }: {
    title: string
    onClose: () => void
    children: ReactNode
}) {
    let dialog = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        let el = dialog.current
        // Guarded, since StrictMode runs this twice in development.
        if (el && !el.open) el.showModal()
    }, [])

    return (
        // The article fills the dialog, so a click on the dialog itself is on the backdrop.
        <dialog ref={dialog} onClose={onClose} onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
            <article>
                <header>
                    <button aria-label="Close" {...{ rel: "prev" }} onClick={() => dialog.current?.close()}></button>
                    <h2 className="inline">{title}</h2>
                </header>
                {children}
            </article>
        </dialog>
    )
}
