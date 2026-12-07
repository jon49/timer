// What the code compiled from .tsx class components calls. A component is a
// <template> cloned for each instance; the elements it changes carry an `x`
// attribute until getXElements picks them up, and its event handlers are
// `_click="name"` attributes that one listener on the document dispatches to
// the nearest `[data-root]` element's `app` (the component), as
// `component.name(event, element)`.
//
// A component's state is signals. Each binding is an effect: it notes the
// signals its getter reads, and when one of them changes, it runs again and
// writes its element if the value changed. Nothing else is written, and
// nothing has to be told to update.
//
// Everything that's the same for every instance of a class is made once, when
// its module loads: the template, the handlers (its methods), and a spec of
// its bindings, each a function called with the component as `this`. An
// instance holds its fields; its signals hold the bindings that read them.

declare global {
    interface Element {
        app?: any
        // The component whose handlers an element in another's content calls.
        owner?: any
    }
}

// --- Signals ---

// The effect running now, which notes the signals it reads.
let active: Effect | null = null
// Effects to run again, and how many runs and batches are under way: their
// writes wait until the last one ends.
let queue: Effect[] = []
let depth = 0

// An effect's flags.
const QUEUED = 1, OFF = 2

// A value that the bindings reading it follow: `count = signal(0)`, read and
// written as `this.count.value`.
export class Signal<T> {
    // The effects that read it: one, or an array once there are more, since
    // most signals of a component have one reader, and an array costs more.
    subs: Effect | Effect[] | null = null
    constructor(private current: T) { }

    get value(): T {
        if (active) active.track(this)
        return this.current
    }

    set value(value: T) {
        if (value === this.current) return
        this.current = value
        let subs = this.subs
        if (!subs) return
        if (Array.isArray(subs)) for (let e of subs) enqueue(e)
        else enqueue(subs)
        flush()
    }

    // The value, without following it.
    peek() {
        return this.current
    }

    add(e: Effect) {
        let subs = this.subs
        if (!subs) this.subs = e
        else if (Array.isArray(subs)) subs.push(e)
        else this.subs = [subs, e]
    }

    delete(e: Effect) {
        let subs = this.subs
        if (subs === e) this.subs = null
        else if (Array.isArray(subs)) {
            let i = subs.indexOf(e)
            subs[i] = subs[subs.length - 1]
            subs.pop()
        }
    }
}

export function signal<T>(value: T) {
    return new Signal(value)
}

// Runs `fn`, then the effects its writes changed, once each.
export function batch<T>(fn: () => T): T {
    depth++
    try {
        return fn()
    } finally {
        depth--
        flush()
    }
}

// Runs `fn` without the effect running now following what it reads.
export function untracked<T>(fn: () => T): T {
    let was = active
    active = null
    try {
        return fn()
    } finally {
        active = was
    }
}

function enqueue(e: Effect) {
    if (e.flags & QUEUED) return
    e.flags |= QUEUED
    queue.push(e)
}

function flush() {
    if (depth) return
    depth++
    try {
        // Runs can queue more.
        for (let i = 0; i < queue.length; i++) {
            let e = queue[i]
            e.flags &= ~QUEUED
            e.run()
        }
    } finally {
        // After an error, what's left doesn't run.
        for (let e of queue) e.flags &= ~QUEUED
        queue.length = 0
        depth--
    }
}

// Something that runs again when a signal it read changes.
abstract class Effect {
    // The signals it read: one, or an array once there are more.
    dep: Signal<any> | Signal<any>[] | null = null
    flags = 0

    abstract compute(): void

    run() {
        if (this.flags & OFF) return
        this.clear()
        let was = active
        active = this
        depth++
        try {
            this.compute()
        } finally {
            active = was
            depth--
        }
        flush()
    }

    track(s: Signal<any>) {
        let dep = this.dep
        if (dep === s) return
        if (!dep) this.dep = s
        else if (Array.isArray(dep)) {
            if (dep.includes(s)) return
            dep.push(s)
        } else this.dep = [dep, s]
        s.add(this)
    }

    clear() {
        let dep = this.dep
        if (!dep) return
        if (Array.isArray(dep)) for (let s of dep) s.delete(this)
        else dep.delete(this)
        this.dep = null
    }

    dispose() {
        this.flags |= OFF
        this.clear()
    }
}

// --- Components ---

// A component. Its fields are its state (signals for what the markup shows),
// its methods its handlers, and its render() returns the JSX the compiler
// turns into its template.
export class Component<P = {}> {
    // The component whose root is this one's, if any.
    $outer?: Component<any>
    constructor(readonly props: P) { }

    render(): JSX.Element {
        throw new Error(`${this.constructor.name} has no render()`)
    }

    // Runs once the component is in the page.
    onMount?(): void
    // Runs when the component is removed.
    onDestroy?(): void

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
    let app = el.owner
    if (app) {
        if (typeof app[name] !== "function") return console.warn(`No action ${name} for`, el)
    } else {
        for (let root = el.closest("[data-root]"); root; root = root.parentElement?.closest("[data-root]") ?? null) {
            if (typeof root.app?.[name] === "function") {
                app = root.app
                break
            }
        }
        if (!app) return console.warn(`No action ${name} for`, el)
    }
    // An event the DOM fires while a binding writes it (a blur) isn't the binding's.
    let was = active
    active = null
    try {
        app[name](e, el)
    } finally {
        active = was
    }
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

// An effect in a list item, which runs again when its key comes back with
// another item, or at another index.
interface ItemEffect {
    setItem(item: unknown, index: number): void
}

interface BlockSpec {
    create(c: Component<any>, at: Comment, item?: unknown, index?: number): Effect & ItemEffect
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
// each child on the way, which the binding follows when it writes.
export type Spec = ([string | number[], string, Get] | [string, "owner"] | [string, BlockSpec])[]

// The node at `path` from `root`.
function follow(root: Node, path: number[]) {
    let node = root
    for (let i of path) {
        node = node.firstChild!
        while (i--) node = node.nextSibling!
    }
    return node
}

// The effects a block made for what it shows, which it disposes when it
// removes it.
type Scope = { dispose(): void }[]

// The scope the effects being made now belong to.
let owner: Scope | null = null

let unset = {}

// One binding: an element, or its text, written with the getter's value.
// `node` is the node it writes, or, if its entry has a path, the root it
// finds it from: holding a node costs its JS wrapper as well as the
// reference, and every binding of an instance holds the same root.
class Binding extends Effect {
    last: unknown = unset
    constructor(readonly c: Component<any>, readonly entry: [string | number[], string, Get], readonly node: Node) {
        super()
    }

    compute() {
        this.write(this.entry[2].call(this.c))
    }

    write(value: unknown) {
        if (value === this.last) return
        this.last = value
        let at = this.entry[0]
        set(typeof at === "string" ? this.node : follow(this.node, at), this.entry[1], value)
    }
}

// A binding in a list item, whose getter takes the item and its index.
class ItemBinding extends Binding implements ItemEffect {
    constructor(c: Component<any>, entry: [string | number[], string, Get], node: Node, public item: unknown, public index: number) {
        super(c, entry, node)
    }

    compute() {
        this.write(this.entry[2].call(this.c, this.item, this.index))
    }

    setItem(item: unknown, index: number) {
        this.item = item
        this.index = index
        this.run()
    }
}

// Binds a template's elements to the component. Each binding writes its
// element, and the scope being made keeps it if it read a signal (else nothing
// can change it), and each block. In a list item (given its index), it keeps
// them all, and returns them, to run again for another item.
export function bind(c: Component<any>, root: Element | null, x: Record<string, any>, spec: Spec, item?: unknown, index?: number) {
    let items = index === undefined ? undefined : [] as ItemEffect[]
    for (let entry of spec) {
        let at = entry[0]
        let el = typeof at !== "string" ? follow(root!, at) : at ? x[at] : root
        if (entry[1] === "owner") el.owner = c
        else if (entry[1] === "slot") {
            let content = entry[2].call(c) as Content | undefined
            content ? el.replaceWith(content.nodes) : el.remove()
        } else if (entry[1] === "child") {
            let child = entry[2].call(c, item, index) as Component<any>
            swap(el, child.render())
            let content = contentOf(child)
            if (content?.items && items) items.push(...content.items)
        } else if (entry.length === 2) {
            let block = entry[1].create(c, swap(el, document.createComment("")), item, index)
            items?.push(block)
            owner?.push(block)
        } else {
            let node = entry[1] === "data" ? swap(el, document.createTextNode("")) : el
            if (typeof at !== "string") node = root!
            let binding = items ? new ItemBinding(c, entry, node, item, index!) : new Binding(c, entry, node)
            binding.run()
            if (items) items.push(binding as ItemBinding)
            if (items || binding.dep) owner?.push(binding)
        }
    }
    return items
}

// The markup between a component's tags, made by the component that wrote it,
// with that component's bindings and handlers: the child shows it at
// `{this.props.children}`.
export class Content {
    nodes: DocumentFragment
    items?: ItemEffect[]

    constructor(writer: Component<any>, t: HTMLTemplateElement, spec: Spec, item?: unknown, index?: number) {
        this.nodes = document.importNode(t.content, true)
        this.items = bind(writer, null, getXElements(this.nodes), spec, item, index)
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
    scope: Scope
    // What runs again for another list item.
    items?: ItemEffect[]
    item?: unknown
    index?: number
}

// Makes a block's element, with what it reads followed by its own bindings,
// not the block's.
function build(c: Component<any>, make: Make, item?: unknown, index?: number): Made {
    let wasActive = active, wasOwner = owner
    let scope: Scope = []
    active = null
    owner = scope
    try {
        // The scope is copied to its length once it's made: an array that's
        // pushed to keeps room to grow, about 16 elements, which a block
        // would carry for as long as it's shown.
        if (typeof make === "function") {
            let child = make.call(c, item, index) as Component<any>
            let root = child.render()
            return { root, scope: scope.slice(), items: contentOf(child)?.items, item, index }
        }
        let [root, x] = clone(make.t)
        let items = bind(c, root, x, make.b, item, index)
        return { root, scope: scope.slice(), items: items?.slice(), item, index }
    } finally {
        active = wasActive
        owner = wasOwner
    }
}

function setItems(items: ItemEffect[] | undefined, item: unknown, index: number) {
    if (items) for (let e of items) e.setItem(item, index)
}

// Calls `$mount` on the components in `root` (once), now that it's in the page.
export function mounted(root: Element) {
    untracked(() => {
        for (let el of [root, ...root.querySelectorAll("[data-root]")]) {
            for (let app = el.app; app; app = app.$outer) {
                let mount = app.$mount
                if (typeof mount !== "function") continue
                app.$mount = null
                mount.call(app)
            }
        }
    })
}

function dispose(scope: Scope) {
    for (let d of scope) d.dispose()
}

function remove(made: Made) {
    dispose(made.scope)
    untracked(() => {
        for (let el of [made.root, ...made.root.querySelectorAll("[data-root]")]) {
            for (let app = el.app; app; app = app.$outer) app.$destroy?.()
        }
    })
    made.root.remove()
}

// {cond && <X/>}, {cond ? <X/> : <Y/>}
export function when(test: Get, yes?: Make, no?: Make): BlockSpec {
    return new WhenSpec(test, yes, no)
}

class WhenSpec implements BlockSpec {
    constructor(readonly test: Get, readonly yes?: Make, readonly no?: Make) { }
    create(c: Component<any>, at: Comment, item?: unknown, index?: number) {
        return new When(c, at, this, item, index)
    }
}

class When extends Effect implements ItemEffect {
    shown?: Made
    showing?: boolean
    constructor(readonly c: Component<any>, readonly at: Comment, readonly spec: WhenSpec, public item?: unknown, public index?: number) {
        super()
        this.run()
    }

    compute() {
        let { c, spec, item, index } = this
        let now = !!spec.test.call(c, item, index)
        if (now === this.showing) return
        this.showing = now
        if (this.shown) remove(this.shown)
        let make = now ? spec.yes : spec.no
        this.shown = make && build(c, make, item, index)
        if (!this.shown) return
        this.at.before(this.shown.root)
        if (this.at.isConnected) mounted(this.shown.root)
    }

    setItem(item: unknown, index: number) {
        this.item = item
        this.index = index
        let was = this.shown
        this.run()
        if (this.shown === was) setItems(was?.items, item, index)
    }

    dispose() {
        super.dispose()
        if (this.shown) dispose(this.shown.scope)
    }
}

// {list.map(item => <X key={...} />)}: one per item, by key (else the item
// itself), in the list's order.
export function each(list: Get, key: Get | null, make: Make): BlockSpec {
    return new EachSpec(list, key, make)
}

class EachSpec implements BlockSpec {
    constructor(readonly list: Get, readonly key: Get | null, readonly make: Make) { }
    create(c: Component<any>, at: Comment, item?: unknown, index?: number) {
        return new Each(c, at, this, item, index)
    }
}

class Each extends Effect implements ItemEffect {
    // What's shown, and the key of each, in the list's order.
    shown: Made[] = []
    keys: unknown[] = []
    constructor(readonly c: Component<any>, readonly at: Comment, readonly spec: EachSpec, public item?: unknown, public index?: number) {
        super()
        this.run()
    }

    // The items with the same key in the same place as last time are given
    // their item where they are, with no Map, so adding to the end of a long
    // list touches only what's new. From the first that differs, the rest are
    // matched by key.
    compute() {
        let { c, spec, shown, keys } = this
        let i = 0
        let rest: unknown[] | null = null
        for (let one of spec.list.call(c, this.item, this.index) as Iterable<unknown>) {
            if (rest) rest.push(one)
            else if (i < keys.length && keys[i] === (spec.key ? spec.key.call(c, one, i) : one)) {
                let made = shown[i]
                if (made.item !== one) {
                    made.item = one
                    setItems(made.items, one, i)
                }
                i++
            } else rest = [one]
        }
        if (rest || i < keys.length) this.reorder(i, rest ?? [])
    }

    // Shows `items` from place `start` on, keeping those whose key was shown
    // after it, by key.
    private reorder(start: number, items: unknown[]) {
        let { c, spec, shown, keys } = this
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
            let k = spec.key ? spec.key.call(c, one, i) : one
            let made = old.get(k)
            if (made) {
                old.delete(k)
                // Its index is where it was last time.
                let was = made.index!
                if (was < last) inOrder = false
                last = was
                from.push(was)
                if (made.item !== one || made.index !== i) {
                    made.item = one
                    made.index = i
                    setItems(made.items, one, i)
                }
            } else {
                made = build(c, spec.make, one, i)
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
            let root = shown[j].root
            let moves = stay ? !stay[j - start] : from[j - start] < 0
            if (moves && root.nextSibling !== ref) parent.insertBefore(root, ref)
            ref = root
        }
        if (this.at.isConnected) for (let made of fresh) mounted(made.root)
    }

    // A list can't be in a list item, but it can be in a block that is.
    setItem(item: unknown, index: number) {
        this.item = item
        this.index = index
        this.run()
    }

    dispose() {
        super.dispose()
        for (let made of this.shown) dispose(made.scope)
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

// Shows a component in `host`: a component with one top-level element goes at
// the end of it; one with more fills it.
export function mount<P>(host: Element, C: new (props: P) => Component<P>, props: P = {} as P) {
    // A component with a <>fragment</> renders into the host it's given.
    let c = new C(props) as Component<P> & { render(host: Element): Element }
    let root = c.render(host)
    if (root !== host) host.append(root)
    mounted(host)
}
