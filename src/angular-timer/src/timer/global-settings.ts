import { Component, computed, signal } from "@angular/core"
import { Dialog } from "../components/dialog"
import { timerStore } from "../shared/data-store"
import { soundOptions } from "../shared/sounds"

const alarmSounds = soundOptions.slice(1)

@Component({
    selector: "li[app-global-settings]",
    imports: [Dialog],
    template: `
        <button (click)="open.set(true)" aria-label="Options for all timers">&#9881;</button>
        @if (open()) {
            <dialog app-dialog (closed)="open.set(false)">
                <article id="app-settings-edit" data-box>
                    <header>
                        <button form="modalClose" aria-label="Close" value="cancel" rel="prev"></button>
                        <h2 class="inline">Options for All Timers</h2>
                    </header>
                    <h3>Allowed Sounds</h3>
                    <form #form (change)="changed(form)">
                        <button type="button" (click)="toggleAll()">{{ allSelected() ? "Deselect All" : "Select All" }}</button>
                        <hr>
                        @for (sound of alarmSounds; track sound[0]) {
                            <label>
                                <input type="checkbox" [value]="sound[0]" [checked]="allowedSounds().includes(sound[0])">
                                {{ sound[1] }}
                            </label>
                        }
                    </form>
                </article>
            </dialog>
        }
    `,
})
export class GlobalSettings {
    protected open = signal(false)
    protected allowedSounds = signal(timerStore.data.allowedSounds)
    protected allSelected = computed(() => this.allowedSounds().length === alarmSounds.length)
    protected alarmSounds = alarmSounds

    protected toggleAll() {
        this.save(this.allSelected() ? [] : alarmSounds.map(([value]) => value))
    }

    protected changed(form: HTMLFormElement) {
        this.save([...form.querySelectorAll<HTMLInputElement>("input[type=checkbox]:checked")].map(el => el.value))
    }

    private save(sounds: string[]) {
        this.allowedSounds.set(sounds)
        timerStore.setAllowedSounds(sounds)
    }
}
