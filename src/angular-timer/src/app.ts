import { Component, signal } from "@angular/core"
import { timerStore } from "./shared/data-store"
import { downloadData, uploadData } from "./shared/data-transfer"
import { GlobalSettings } from "./timer/global-settings"
import { Timer } from "./timer/timer"

@Component({
    selector: "app-root",
    imports: [GlobalSettings, Timer],
    template: `
        <header>
            <nav focusgroup="toolbar">
                <ul>
                    <li class="pb-0 pt-0">
                        <h1 class="m-0">
                            <img (click)="addTimer()" class="pointer" src="/images/timer.svg" alt="Timer Hourglass logo"
                                style="height: 2em; width: 1.56em;">
                        </h1>
                    </li>
                </ul>
                <ul>
                    <li><button class="theme-toggle" aria-label="Toggle theme" title="Toggle theme"></button></li>
                    <li><button (click)="addTimer()" focusgroupstart>Add Timer</button></li>
                    <li app-global-settings></li>
                    <li><button (click)="downloadData()" aria-label="Download timer data" title="Download timer data">&#11015;</button></li>
                    <li><button (click)="uploadData()" aria-label="Upload timer data" title="Upload timer data">&#11014;</button></li>
                </ul>
            </nav>
        </header>

        <main id="timer">
            <section class="grid timer-cards">
                @for (id of timerIds(); track id) {
                    <article app-timer focusgroup="toolbar nomemory" [timerId]="id" (deleted)="removeTimer(id)"></article>
                }
            </section>
        </main>

        <footer>
            <a href="https://github.com/jon49/timer/tree/master/src/angular-timer">Source Code</a>
            <br>
            <small>Created with <a href="https://angular.dev/">Angular</a></small>
            <br>
            <small><a href="credits.html">Credits</a></small>
        </footer>
    `,
})
export class App {
    protected timerIds = signal(timerStore.timerIds)
    protected downloadData = downloadData
    protected uploadData = uploadData

    protected addTimer() {
        const id = timerStore.newTimer().id
        this.timerIds.update(ids => [...ids, id])
    }

    protected removeTimer(id: number) {
        timerStore.deleteTimer(id)
        this.timerIds.update(ids => ids.filter(x => x !== id))
    }
}
