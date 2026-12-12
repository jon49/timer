// The focusgroup attributes (Chromium 150), which Solid's types don't know
// yet. Solid sets them on the element as they are.
import "@solidjs/web"

declare module "@solidjs/web" {
    namespace JSX {
        interface HTMLAttributes<T> {
            focusgroup?: string
            focusgroupstart?: ""
        }
    }
}
