// What the code compiled from .tsx class components calls. A component is a
// <template> cloned for each instance; the elements it changes carry an `x`
// attribute until getXElements picks them up, and its event handlers are
// `_click="name"` attributes that one listener on the document dispatches to
// the nearest `[data-root]` element's `app` (the component), as
// `component.name(event, element)`. After a handler runs, the component's
// `update()` writes every binding that changed into the DOM.
//
// Everything that's the same for every instance of a class is made once, when
// its module loads: the template, the handlers (its methods), and a spec of
// its bindings, each a function called with the component as `this`. An
// instance holds only its fields, and a Bound: its elements, and the values
// last written to them.

declare global {
    interface Element {
        app?: any
        // The component whose handlers an element in another's content calls.
        owner?: any
    }
}

// A component. Its fields are its state, its methods its handlers, and its
// render() returns the JSX the compiler turns into its template.
export class Component<P = {}> {
    $bound?: Bound | Content
    // The component whose root is this one's, if any.
    $outer?: Component<any>
    constructor(readonly props: P) { }

    render(): JSX.Element {
        throw new Error(`${this.constructor.name} has no render()`)
    }

    // Writes what changed into the DOM. Code run from the markup does this
    // afterwards; anything else (a timeout, a tick) calls it.
    update() {
        this.$bound?.update()
    }

    // Runs once the component is in the page.
    onMount?(): void
    // Runs when the component is removed.
    onDestroy?(): void

    $update() { this.update() }
    $mount() { this.onMount?.() }
    $destroy() { this.onDestroy?.() }
}

// --- Events ---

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
    let owner = el.owner
    if (owner) {
        if (typeof owner[name] !== "function") return console.warn(`No action ${name} for`, el)
        owner[name](e, el)
        owner.$update?.()
        return
    }
    for (let root = el.closest("[data-root]"); root; root = root.parentElement?.closest("[data-root]") ?? null) {
        let app = root.app
        if (typeof app?.[name] !== "function") continue
        app[name](e, el)
        app.$update?.()
        return
    }
    console.warn(`No action ${name} for`, el)
}

// --- Templates ---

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

// --- Bindings ---

type Get = (this: any, item?: any, index?: number) => unknown
// A component (a function that makes it) or a template and its spec.
type Make = Get | { t: HTMLTemplateElement, b: Spec }

interface BlockSpec {
    create(c: Component<any>, at: Comment): { update(item?: unknown, index?: number): void }
}

// What a template's elements show, made once per template: [x name, what,
// value], [x name, "child", make], [x name, "slot", get], [x name, "owner"]
// or [x name, block]. The name "" is the root. `what` is an attribute, a
// property (`value`, `checked`, `hidden`, ...), "text" for an element's text,
// or "data" for a `{value}` that shares its element with other content. A
// "slot" is where the content given to the component goes, and an "owner" an
// element of that content with a handler, which calls the component that
// wrote the content.
// A binding's node can also be named by its path from the root, the index of
// each child on the way, which the update follows when its value changes.
export type Spec = ([string | number[], string, Get] | [string, "owner"] | [string, BlockSpec])[]

let unset = {}

// One instance's elements for a spec, and the values last written to them.
// The node at `path` from `root`.
function follow(root: Node, path: number[]) {
    let node = root
    for (let i of path) {
        node = node.firstChild!
        while (i--) node = node.nextSibling!
    }
    return node
}

// One instance's nodes for a spec, and the values last written to them. A
// node with a path isn't kept: the update finds it from the root, since
// holding a node costs its JS wrapper as well as the reference.
export class Bound {
    // Only blocks, children's content and the nodes found by `x`, in the
    // spec's order.
    nodes: any[] = []
    // A value for each binding, in order.
    last: unknown[] = []

    constructor(readonly c: Component<any>, readonly root: Element | null, x: Record<string, any>, readonly spec: Spec, item?: unknown, index?: number) {
        for (let entry of spec) {
            let at = entry[0]
            let el = typeof at !== "string" ? follow(root!, at) : at ? x[at] : root
            if (entry[1] === "owner") el.owner = c
            else if (entry[1] === "slot") {
                let content = entry[2].call(c) as Content | undefined
                content ? el.replaceWith(content.nodes) : el.remove()
            } else if (entry.length === 2) this.nodes.push(entry[1].create(c, swap(el, document.createComment(""))))
            else if (entry[1] === "child") {
                let child = entry[2].call(c, item, index) as Component<any>
                swap(el, child.render())
                this.nodes.push(contentOf(child))
            } else {
                if (entry[1] === "data") el = swap(el, document.createTextNode(""))
                if (typeof at === "string") this.nodes.push(el)
                this.last.push(unset)
            }
        }
        // Copied to their length: an array that's pushed to keeps room to
        // grow, about 16 elements, which an instance would carry.
        this.nodes = this.nodes.slice()
        this.last = this.last.slice()
    }

    update(item?: unknown, index?: number) {
        let { c, spec, nodes, last } = this
        // The next of `nodes` and of `last`.
        let n = 0, l = 0
        for (let entry of spec) {
            if (entry[1] === "owner" || entry[1] === "slot") continue
            if (entry.length === 2 || entry[1] === "child") {
                nodes[n++]?.update(item, index)
                continue
            }
            let at = entry[0]
            let node = typeof at === "string" ? nodes[n++] : null
            let value = entry[2].call(c, item, index)
            if (value === last[l++]) continue
            last[l - 1] = value
            set(node ?? follow(this.root!, at as number[]), entry[1], value)
        }
    }
}

// The markup between a component's tags, made by the component that wrote it,
// with that component's bindings and handlers: the child shows it at
// `{this.props.children}`, and the writer updates it.
export class Content {
    nodes: DocumentFragment
    bound: Bound

    constructor(owner: Component<any>, t: HTMLTemplateElement, spec: Spec, item?: unknown, index?: number) {
        this.nodes = document.importNode(t.content, true)
        this.bound = new Bound(owner, null, getXElements(this.nodes), spec, item, index)
        this.bound.update(item, index)
    }

    update(item?: unknown, index?: number) {
        this.bound.update(item, index)
    }
}

// The content given to a component, if any.
export function contentOf(c: Component<any>) {
    let content = (c.props as any)?.children
    return content instanceof Content ? content : undefined
}

// Puts `node` in place of a placeholder <template>.
function swap<T extends Node>(placeholder: Element, node: T) {
    placeholder.replaceWith(node)
    return node
}

let properties = new Set(["checked", "hidden", "disabled", "selected", "open", "required", "multiple"])

function set(node: Node, what: string, value: unknown) {
    if (what === "text" || what === "data") {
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

// --- Blocks ---

interface Made {
    root: Element
    bound?: Bound | Content
    // In a list, where it was last time.
    place?: number
}

function build(c: Component<any>, make: Make, item?: unknown, index?: number): Made {
    if (typeof make === "function") {
        let child = make.call(c, item, index) as Component<any>
        return { root: child.render(), bound: contentOf(child) }
    }
    let [root, x] = clone(make.t)
    let bound = new Bound(c, root, x, make.b, item, index)
    bound.update(item, index)
    return { root, bound }
}

// Calls `$mount` on the components in `root` (once), now that it's in the page.
export function mounted(root: Element) {
    for (let el of [root, ...root.querySelectorAll("[data-root]")]) {
        for (let app = el.app; app; app = app.$outer) {
            let mount = app.$mount
            if (typeof mount !== "function") continue
            app.$mount = null
            mount.call(app)
        }
    }
}

function remove(made: Made) {
    for (let el of [made.root, ...made.root.querySelectorAll("[data-root]")]) {
        for (let app = el.app; app; app = app.$outer) app.$destroy?.()
    }
    made.root.remove()
}

// {cond && <X/>}, {cond ? <X/> : <Y/>}
export function when(test: Get, yes?: Make, no?: Make): BlockSpec {
    return { create: (c, at) => new When(c, at, test, yes, no) }
}

class When {
    shown?: Made
    showing?: boolean
    constructor(readonly c: Component<any>, readonly at: Comment, readonly test: Get, readonly yes?: Make, readonly no?: Make) { }

    update(item?: unknown, index?: number) {
        let now = !!this.test.call(this.c, item, index)
        if (now === this.showing) {
            this.shown?.bound?.update(item, index)
            return
        }
        this.showing = now
        if (this.shown) remove(this.shown)
        let make = now ? this.yes : this.no
        this.shown = make && build(this.c, make, item, index)
        if (!this.shown) return
        this.at.before(this.shown.root)
        if (this.at.isConnected) mounted(this.shown.root)
    }
}

// {list.map(item => <X key={...} />)}: one per item, by key (else the item
// itself), in the list's order.
export function each(list: Get, key: Get | null, make: Make): BlockSpec {
    return { create: (c, at) => new Each(c, at, list, key, make) }
}

class Each {
    // What's shown, and the key of each, in the list's order.
    shown: Made[] = []
    keys: unknown[] = []
    constructor(readonly c: Component<any>, readonly at: Comment, readonly list: Get, readonly key: Get | null, readonly make: Make) { }

    // The items with the same key in the same place as last time update where
    // they are, with no Map, so adding to the end of a long list touches only
    // what's new. From the first that differs, the rest are matched by key.
    update(item?: unknown, index?: number) {
        let { c, key, shown, keys } = this
        let i = 0
        let rest: unknown[] | null = null
        for (let one of this.list.call(c, item, index) as Iterable<unknown>) {
            if (rest) rest.push(one)
            else if (i < keys.length && keys[i] === (key ? key.call(c, one, i) : one)) {
                shown[i].bound?.update(one, i)
                i++
            } else rest = [one]
        }
        if (rest || i < keys.length) this.reorder(i, rest ?? [])
    }

    // Shows `items` from place `start` on, keeping those whose key was shown
    // after it, by key.
    private reorder(start: number, items: unknown[]) {
        let { c, key, shown, keys } = this
        let old = new Map<unknown, Made>()
        for (let j = start; j < keys.length; j++) old.set(keys[j], shown[j])
        shown.length = keys.length = start
        // For each item, in the new order, where it was before (-1 if new).
        let from: number[] = []
        // Whether the items kept are still in the order they were in.
        let inOrder = true
        let last = -1
        let fresh: Made[] = []
        let i = start
        for (let one of items) {
            let k = key ? key.call(c, one, i) : one
            let made = old.get(k)
            if (made) {
                old.delete(k)
                made.bound?.update(one, i)
                let was = made.place!
                if (was < last) inOrder = false
                last = was
                from.push(was)
            } else {
                made = build(c, this.make, one, i)
                fresh.push(made)
                from.push(-1)
            }
            shown.push(made)
            keys.push(k)
            i++
        }
        for (let gone of old.values()) remove(gone)
        // The items kept that stay where they are: all of them, if they're in
        // order; else the longest run of them still in their old order. The
        // rest move, back to front, each to just before the item after it.
        let stay = inOrder ? null : staying(from)
        let parent = this.at.parentNode!
        let ref: Node = this.at
        for (let j = shown.length - 1; j >= start; j--) {
            let made = shown[j]
            made.place = j
            let moves = stay ? !stay[j - start] : from[j - start] < 0
            if (moves && made.root.nextSibling !== ref) parent.insertBefore(made.root, ref)
            ref = made.root
        }
        if (this.at.isConnected) for (let made of fresh) mounted(made.root)
    }
}

// Which items stay in place when a list is reordered: the longest
// subsequence of those kept (`from[i]` >= 0) whose old places increase, so
// that the fewest move. Swapping two rows moves two.
function staying(from: number[]) {
    let stay = new Array<boolean>(from.length).fill(false)
    // tails[n]: the item that ends the run of length n + 1 with the lowest old place.
    let tails: number[] = []
    let prev = new Array<number>(from.length)
    for (let i = 0; i < from.length; i++) {
        let was = from[i]
        if (was < 0) continue
        let lo = 0, hi = tails.length
        while (lo < hi) {
            let mid = (lo + hi) >> 1
            if (from[tails[mid]] < was) lo = mid + 1
            else hi = mid
        }
        prev[i] = lo ? tails[lo - 1] : -1
        tails[lo] = i
    }
    for (let i = tails.length ? tails[tails.length - 1] : -1; i >= 0; i = prev[i]) stay[i] = true
    return stay
}

// A callback prop: after it runs, the component that passed it updates.
export function after<A extends unknown[]>(fn: (...args: A) => unknown, c: Component<any>) {
    return (...args: A) => {
        fn(...args)
        c.update()
    }
}

// Shows a component in `host`: a component with one top-level element goes at
// the end of it; one with more fills it.
export function mount<P>(host: Element, C: new (props: P) => Component<P>, props: P = {} as P) {
    // A component with a <>fragment</> renders into the host it's given.
    let c = new C(props) as Component<P> & { render(host: Element): Element }
    let root = c.render(host)
    if (root !== host) host.append(root)
    mounted(host)
}
