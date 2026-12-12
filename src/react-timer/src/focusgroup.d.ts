// The focusgroup attributes (Chromium 150), which React's types don't know
// yet. React passes them to the element as they are.
import "react"

declare module "react" {
    interface HTMLAttributes<T> {
        focusgroup?: string
        focusgroupstart?: ""
    }
}
