import { timerStore } from "../shared/data-store"
import { tickCoordinator } from "../shared/tick-coordinator"
import { soundOptions } from "../shared/sounds"
import { formatTime, TimerState } from "../shared/utils"
import van from "vanjs-core"
import type { State } from "vanjs-core"
import type { TimerData } from "../shared/types"

let { button } = van.tags
let { derive } = van

// The Start/Stop button, and the countdown behind it, kept in `timeLeft` for
// the card's time to show.
export function CountDownTimer(id: number, timer: State<TimerData>, timerState: State<TimerState>, timeLeft: State<number>) {
    // Made when the alarm first rings, not for every card on the page.
    let audioEl: HTMLAudioElement | undefined
    let alarmTitle = ""
    let clockStartedTime = 0
    let totalTime = 0
    let timeoutId: number | null = null
    let alarmTimeoutId: number | null = null

    function tick(now: number) {
        timeLeft.val = totalTime - Math.floor((now - clockStartedTime) / 1e3)
    }

    function clearTimeouts() {
        if (timeoutId) clearTimeout(timeoutId)
        timeoutId = null
        if (alarmTimeoutId) clearTimeout(alarmTimeoutId)
        alarmTimeoutId = null
    }

    derive(() => {
        switch (timerState.val) {
            case "running":
                totalTime = timerStore.getTotalTime(id)
                clockStartedTime = Date.now()
                timeLeft.val = totalTime
                tickCoordinator.subscribe(id, tick)
                timeoutId = setTimeout(() => timerState.val = "alarm", totalTime * 1e3)
                break
            case "alarm":
                tickCoordinator.unsubscribe(id)
                ringAlarm()
                break
            case "stopped":
            case "deleting":
                clearTimeouts()
                audioEl?.pause()
                tickCoordinator.unsubscribe(id)
                break
        }
    })

    function ringAlarm() {
        clearTimeouts()
        // Stop after 2 minutes, with a sound or without one.
        alarmTimeoutId = setTimeout(() => timerState.val = "stopped", 12e4)
        let soundInfo = getAlarm(timer.rawVal.sound, timerStore.data.allowedSounds)
        if (!soundInfo) return

        if (!audioEl) {
            audioEl = new Audio()
            audioEl.loop = true
        }
        let audio = audioEl
        alarmTitle = soundInfo.title
        audio.src = soundInfo.url
        let volume = 1
        audio.volume = volume / 100
        let audioFadeIn = setInterval(() => {
            if (volume < 100) {
                volume += 1
                audio.volume = volume / 100
            } else {
                clearInterval(audioFadeIn)
            }
        }, 1200)

        audio.play()
            .catch(x => console.error("Audio failed to start.", x))
    }

    let $timer: HTMLButtonElement

    return [
        ($timer = button({
            onclick: () => timerState.val = timerState.val === "stopped" ? "running" : "stopped",
            class: "clock",
            style: "width: 140px",
            focusgroupstart: "",
            title: () => timerState.val === "alarm" ? alarmTitle : "Click to stop.",
            ariaLabel: () => timerState.val === "running" ? "Click to stop." : "Click to start."
        }, () => {
            if (timerState.val === "alarm") {
                // With the focus ring, even after a mouse click (a plain focus() has none
                // then). Blurred first, since focusing the button that already has the
                // focus (Start was clicked) changes nothing.
                $timer.blur()
                $timer.focus({ focusVisible: true })
                return "Stop"
            } else if (timerState.val === "stopped") {
                return "Start"
            }
            return "Stop"
        })),
    ]
}

export function formatClock(time: number): string {
    if (time < 1) return "00:00:00"
    let hours = Math.floor(time / 3600)
    let minutes = Math.floor((time % 3600) / 60)
    let seconds = time % 60
    return `${formatTime(hours, "00")}:${formatTime(minutes, "00")}:${formatTime(seconds, "00")}`
}

let alarmIds = soundOptions.slice(1).map(([value]) => value)
function getAlarm(sound: string | null, allowedSounds: string[]): { url: string, title: string } | undefined {
    // No sound of its own (Default) or "Random" both pick from the allowed sounds.
    if (!sound || sound === "random") {
        let allowedAlarms = alarmIds.filter(x => allowedSounds.length === 0 || allowedSounds.includes(x))
        if (allowedAlarms.length === 0) allowedAlarms = alarmIds
        return getAlarm(allowedAlarms[Math.floor(Math.random() * allowedAlarms.length)], allowedSounds)
    }
    let alarm = soundOptions.find(([name]) => name === sound)
    if (!alarm || !alarm[2]) return
    return { url: alarm[2], title: alarm[1] }
}