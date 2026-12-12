// The focusgroup attributes (Chromium 150), which Svelte's types don't know
// yet. Svelte sets them on the element as they are.
declare module "svelte/elements" {
    export interface HTMLAttributes<T> {
        focusgroup?: string
        focusgroupstart?: boolean | ""
    }
}

export {}
