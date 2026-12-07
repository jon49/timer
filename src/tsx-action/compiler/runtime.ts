// What the code compiled from .tsx components calls. A component is a
// <template> cloned for each instance; the elements it changes carry an `x`
// attribute until getXElements picks them up, and its event handlers are
// `_click="name"` attributes that one listener on the document dispatches to
// the nearest `[data-root]` element's `app`, as `handler(event, element)`.
// After a handler runs, its component's `$update` writes every binding that
// changed into the DOM.

type App = Record<string, any> & {
    $update?: () => void
    $mount?: (() => void) | null
    $destroy?: () => void
}

declare global {
    interface Element {
        app?: App
    }
}

// An instance of a block's content: its element, how to refresh it, and how to
// hand it a new list item. A component is just its root element.
export interface Instance {
    root: Element
    update?: () => void
    set?: (item: any, index: number) => void
}

type Binding = [Node, string, () => unknown] | (() => void)

let listening = new Set<string>()

// Listens on the document for these events, in the capture phase so that
// events that don't bubble (a dialog's `close`) are seen too.
export function on(...events: string[]) {
    for (let event of events) {
        if (listening.has(event)) continue
        listening.add(event)
        document.addEventListener(event, dispatch, true)
    }
}

function dispatch(e: Event) {
    if (!(e.target instanceof Element)) return
    let el = e.target.closest(`[_${e.type}]`)
    if (!el) return
    let name = el.getAttribute(`_${e.type}`)!
    for (let root = el.closest("[data-root]"); root; root = root.parentElement?.closest("[data-root]") ?? null) {
        let app = root.app
        let fn = app?.[name]
        if (typeof fn !== "function") continue
        fn.call(app, e, el)
        app!.$update?.()
        return
    }
    console.warn(`No action ${name} for`, el)
}

export function template(html: string) {
    let t = document.createElement("template")
    t.innerHTML = html
    return t
}

// A copy of the template's one element, and the elements in it by their `x`.
export function clone(t: HTMLTemplateElement): [HTMLElement, Record<string, any>] {
    let root = document.importNode(t.content.firstElementChild!, true) as HTMLElement
    return [root, getXElements(root)]
}

// Fills `host` with a copy of the template, for a component with more than
// one top-level element. Returns its elements by their `x`.
export function fill(host: Element, t: HTMLTemplateElement) {
    let content = document.importNode(t.content, true)
    let x = getXElements(content)
    host.setAttribute("data-root", "")
    host.append(content)
    return x
}

// The elements under `root` with an `x` attribute, by that name.
export function getXElements(root: ParentNode) {
    let x: Record<string, any> = {}
    // The `x` stays: a copy of a template shares its elements' attributes
    // with the template until one of them changes, and taking it out would
    // give each element its own (about 55 bytes of DOM each).
    for (let el of root.querySelectorAll("[x]")) {
        x[el.getAttribute("x")!] = el
    }
    return x
}

// Swaps a placeholder <template> for an empty text node, for a `{value}` that
// shares its element with other content.
export function text(placeholder: Element) {
    let node = document.createTextNode("")
    placeholder.replaceWith(node)
    return node
}

// Swaps a placeholder <template> for a comment, where a block puts its content.
export function anchor(placeholder: Element) {
    let node = document.createComment("")
    placeholder.replaceWith(node)
    return node
}

// Puts a child component in place of its placeholder <template>.
export function child(placeholder: Element, root: Element) {
    placeholder.replaceWith(root)
    return root
}

let unset = {}

// Returns a function that writes each binding whose value changed since it
// last ran: [node, what, value]. A function in the list is a block's update.
export function updater(...bindings: Binding[]) {
    let last: unknown[] = bindings.map(() => unset)
    return () => {
        for (let i = 0; i < bindings.length; i++) {
            let b = bindings[i]
            if (typeof b === "function") {
                b()
                continue
            }
            let value = b[2]()
            if (value === last[i]) continue
            last[i] = value
            set(b[0], b[1], value)
        }
    }
}

let properties = new Set(["checked", "hidden", "disabled", "selected", "open", "required", "multiple"])

function set(node: Node, what: string, value: unknown) {
    if (what === "text") {
        let text = node instanceof Text ? node : node.firstChild
        // Rewrite the text node in place rather than replacing it.
        if (text instanceof Text && !text.nextSibling) text.data = String(value ?? "")
        else node.textContent = String(value ?? "")
    } else if (what === "value") {
        (node as HTMLInputElement).value = String(value ?? "")
    } else if (properties.has(what)) {
        (node as any)[what] = !!value
    } else if (value == null || value === false) {
        (node as Element).removeAttribute(what)
    } else {
        (node as Element).setAttribute(what, value === true ? "" : String(value))
    }
}

function instance(made: Element | Instance): Instance {
    return made instanceof Element ? { root: made } : made
}

// Calls `$mount` on the components in `root` (once), now that it's in the page.
export function mounted(root: Element) {
    for (let el of [root, ...root.querySelectorAll("[data-root]")]) {
        let mount = el.app?.$mount
        if (!mount) continue
        el.app!.$mount = null
        mount()
    }
}

function remove(made: Instance) {
    for (let el of [made.root, ...made.root.querySelectorAll("[data-root]")]) el.app?.$destroy?.()
    made.root.remove()
}

// {#if}: shows what `yes` makes while `test` is true, else what `no` makes.
export function when(at: Comment, test: () => unknown, yes: () => Element | Instance, no?: () => Element | Instance) {
    let shown: Instance | undefined
    let showing: boolean | undefined
    return () => {
        let now = !!test()
        if (now !== showing) {
            showing = now
            if (shown) remove(shown)
            let make = now ? yes : no
            shown = make && instance(make())
            if (shown) {
                at.before(shown.root)
                if (at.isConnected) mounted(shown.root)
                return
            }
        }
        shown?.update?.()
    }
}

// {#each}: one instance per item of `list`, by key, in the list's order.
export function each<T>(
    at: Comment,
    list: () => Iterable<T>,
    key: (item: T, index: number) => unknown,
    make: (item: T, index: number) => Element | Instance,
) {
    let made = new Map<unknown, Instance>()
    return () => {
        let next = new Map<unknown, Instance>()
        let fresh: Instance[] = []
        let i = 0
        for (let item of list()) {
            let k = key(item, i)
            let one = made.get(k)
            if (one) {
                made.delete(k)
                one.set?.(item, i)
                one.update?.()
            } else {
                one = instance(make(item, i))
                fresh.push(one)
            }
            next.set(k, one)
            i++
        }
        for (let gone of made.values()) remove(gone)
        made = next
        // Back to front, moving only what isn't already in place.
        let parent = at.parentNode!
        let ref: Node = at
        let all = [...next.values()]
        for (let j = all.length - 1; j >= 0; j--) {
            let root = all[j].root
            if (root.nextSibling !== ref) parent.insertBefore(root, ref)
            ref = root
        }
        if (at.isConnected) for (let one of fresh) mounted(one.root)
    }
}

// A component's second argument: how it updates and hears about its life.
export interface Life {
    // Writes what changed into the DOM. Code run from the markup does this
    // afterwards; anything else (a timeout, a tick) calls it.
    update(): void
    // Runs `fn` once the component is in the page.
    onMount(fn: () => void): void
    // Runs `fn` when the component is removed.
    onDestroy(fn: () => void): void
}

// A component's Life, which becomes its app. `host` is where a component with
// more than one top-level element (a <>fragment</>) goes.
export function life(host?: Element) {
    let mounts: (() => void)[] = [], destroys: (() => void)[] = []
    let self = {
        host: host!,
        $update() { },
        update() { self.$update() },
        onMount(fn: () => void) { mounts.push(fn) },
        onDestroy(fn: () => void) { destroys.push(fn) },
        $mount: (() => mounts.forEach(fn => fn())) as (() => void) | null,
        $destroy: () => destroys.forEach(fn => fn()),
    }
    return self
}

// A callback prop: after it runs, the component that passed it updates.
export function after<A extends unknown[]>(fn: (...args: A) => unknown, life: { $update(): void }) {
    return (...args: A) => {
        fn(...args)
        life.$update()
    }
}

// Shows a component in `host`: a component with one top-level element goes at
// the end of it; one with more fills it.
export function mount(host: Element, Component: (props: any, life: Life) => Element, props = {}) {
    let root = Component(props, life(host))
    if (root !== host) host.append(root)
    mounted(host)
}
