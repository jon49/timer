import { useEffect, useState } from "react"
import { tickCoordinator } from "../shared/tick-coordinator"
import type { Run } from "./Timer"

/**
 * The seconds left on a running timer, refreshed by the shared ticker. It's
 * worked out from the wall clock, so it stays right when the tab is throttled.
 */
export function useSecondsLeft(id: number, run: Run) {
    // The ticker's time, in milliseconds. Before the first tick of a run it's
    // from an earlier one (or 0), and none of the time counts as gone yet.
    let [now, setNow] = useState(0)

    useEffect(() => {
        if (run.status !== "running") return
        tickCoordinator.subscribe(id, setNow)
        return () => tickCoordinator.unsubscribe(id)
    }, [id, run])

    if (run.status !== "running") return 0
    return run.seconds - Math.max(0, Math.floor((now - run.startedAt) / 1e3))
}
