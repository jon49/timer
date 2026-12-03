import { Component, input, output } from "@angular/core"
import { soundOptions } from "../shared/sounds"

// The content of a timer's options dialog.
@Component({
    selector: "article[app-timer-settings]",
    template: `
        <header>
            <button form="modalClose" aria-label="Close" value="cancel" rel="prev"></button>
            <h2 class="inline">Options</h2>
        </header>
        <fieldset (change)="changed($event)">
            <legend>Sound</legend>
            <label>
                <input type="radio" name="sound" value="default" [checked]="sound() == null">
                Default
            </label>
            @for (option of soundOptions; track option[0]) {
                <label>
                    <input type="radio" name="sound" [value]="option[0]" [checked]="option[0] === sound()">
                    {{ option[1] }}
                </label>
            }
        </fieldset>
    `,
})
export class TimerSettings {
    readonly sound = input.required<string | null>()
    readonly soundChange = output<string | null>()
    protected soundOptions = soundOptions

    protected changed(e: Event) {
        const value = (e.target as HTMLInputElement).value
        this.soundChange.emit(value === "default" ? null : value)
    }
}
