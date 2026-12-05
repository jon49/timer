import { Component } from "../compiler/runtime.ts"
import { closeOnBackdrop } from "./dialog.ts"

interface Props {
    title: string
    // The id of the form its Close button submits.
    form: string
    onClose: () => void
    children?: JSX.Children
}

// A modal dialog, open from the moment it's shown, with a Close button and
// the content it's given.
export default class Dialog extends Component<Props> {
    dialog!: HTMLDialogElement

    onMount() {
        this.dialog.showModal()
    }

    render() {
        return <dialog ref={this.dialog} onclick={closeOnBackdrop} onclose={() => this.props.onClose()}>
            <article data-box>
                <header>
                    <button form={this.props.form} aria-label="Close" value="cancel" rel="prev"></button>
                    <h2 class="inline">{this.props.title}</h2>
                </header>
                {this.props.children}
            </article>
            <form id={this.props.form} method="dialog"></form>
        </dialog>
    }
}
