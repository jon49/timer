import { type Ref, useState } from "react"
import { formatTime } from "../shared/utils"

/**
 * One of a time's hours, minutes or seconds. What's typed is kept here until
 * the focus leaves; then it's saved if it's a whole number from 0 to `max`, and
 * the saved value shows again either way, as two digits.
 */
export function TimeInput({ ref, name, max, value, onCommit }: {
    ref?: Ref<HTMLInputElement>
    name: string
    max: number
    value: number
    onCommit: (value: number) => void
}) {
    let [draft, setDraft] = useState<string | null>(null)

    function commit() {
        if (draft == null) return
        let typed = +draft
        if (Number.isInteger(typed) && typed >= 0 && typed <= max) onCommit(typed)
        setDraft(null)
    }

    return (
        <input ref={ref} name={name} type="number" placeholder={name[0]}
            value={draft ?? formatTime(value)}
            onChange={e => setDraft(e.target.value)}
            onBlur={commit} />
    )
}
