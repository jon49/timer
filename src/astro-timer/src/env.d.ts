// main.css styles a dialog's Close button by rel="prev", which isn't a
// button's attribute in HTML, so Astro's types need telling.
declare namespace astroHTML.JSX {
    interface ButtonHTMLAttributes {
        rel?: string
    }
    // The focusgroup attributes (Chromium 150), which Astro's types don't
    // know yet.
    interface HTMLAttributes {
        focusgroup?: string
        focusgroupstart?: boolean | ""
    }
}

// The events the components talk to each other through.
interface DocumentEventMap {
    // Header -> TimerList.
    "timer:add": Event
    // A card -> TimerOptions, with the timer's id.
    "timer:options": CustomEvent<number>
}
