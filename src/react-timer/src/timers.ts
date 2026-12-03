import { createContext, type Dispatch } from "react"
import type { TimerData, TimerInfo } from "./shared/types"

// All the saved data lives in one reducer, at the top of the app. Components
// read it through props and change it by dispatching these.
export type TimersAction =
    | { type: "add" }
    | { type: "delete", id: number }
    | { type: "update", id: number, patch: Partial<Omit<TimerData, "id">> }
    | { type: "setAllowedSounds", sounds: string[] }

export function timersReducer(data: TimerInfo, action: TimersAction): TimerInfo {
    switch (action.type) {
        case "add": {
            let id = Math.max(0, ...data.timers.map(t => t.id)) + 1
            let timer: TimerData = { id, hours: 0, minutes: 0, seconds: 0, title: "", sound: null }
            return { ...data, timers: [...data.timers, timer] }
        }
        case "delete":
            return { ...data, timers: data.timers.filter(t => t.id !== action.id) }
        case "update":
            return { ...data, timers: data.timers.map(t => t.id === action.id ? { ...t, ...action.patch } : t) }
        case "setAllowedSounds":
            return { ...data, allowedSounds: action.sounds }
    }
}

export let TimersDispatch = createContext<Dispatch<TimersAction>>(() => {})

export function totalSeconds(timer: TimerData) {
    return timer.hours * 3600 + timer.minutes * 60 + timer.seconds
}
