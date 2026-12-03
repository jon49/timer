import { afterNextRender, Component, ElementRef, inject, output } from "@angular/core"

/** Native modal `<dialog>`; render it to open, `closed` fires when it closes. */
@Component({
    selector: "dialog[app-dialog]",
    template: `<ng-content /><form id="modalClose" class="inline" method="dialog"></form>`,
    host: { "(click)": "onClick($event)", "(close)": "closed.emit()" },
})
export class Dialog {
    readonly closed = output()
    private dialog: HTMLDialogElement = inject(ElementRef).nativeElement

    constructor() {
        afterNextRender(() => this.dialog.showModal())
    }

    // Clicks inside the content box are ignored; clicks on the backdrop close.
    protected onClick(e: MouseEvent) {
        if ((e.target as HTMLElement).closest("[data-box]")) return
        this.dialog.close()
    }
}
