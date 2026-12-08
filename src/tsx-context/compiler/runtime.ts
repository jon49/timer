// What the code compiled from .tsx function components calls. A component is a
// <template> cloned for each instance; the nodes it changes are found by their
// path from its root, or where that can't be counted by an `x` attribute that
// getXElements picks up, and its event handlers are
// `_click="name"` attributes that one listener on the document dispatches to
// the nearest `[data-root]` element's `app`.
//
// The compiler lifts a component's functions out of it, to module level, as
// plain functions made once, that take an instance's context (`$`) first. The
// context is one plain object, the instance's state: what the lifted code
// reads of the component's variables, its handlers (`$on`, the component's own
// table of lifted functions) and its Bound. That, and the elements it
// changes, is all an instance keeps.

declare global {
    interface Element {
        app?: Context
        // The component whose handlers an element in another's content calls.
        owner?: Context
        // A list item's root, in a list whose items have handlers that use
        // them: its item and index (`itemOf`).
        $item?: unknown
        $index?: number
    }
}

// A handler or hook, made once per component, which takes an instance's
// context first.
export type Action = ($: any, ...args: any[]) => unknown

// An instance's state. The compiler adds a field for each variable that
// lifted code reads.
export interface Context {
    // The component's handlers by name, and its `$mount` and `$destroy` hooks.
    $on: Record<string, Action>
    $bound?: Bound
    [field: string]: any
}

// A component's second argument: how it updates and hears about its life.
// Destructure it (`{ update, onMount }: Life`); the compiler replaces each.
export interface Life {
    // Writes what changed into the DOM. Code run from the markup does this
    // afterwards; anything else (a timeout, a tick) calls it.
    update(): void
    // Runs `fn` once the component is in the page. A statement of its own at
    // the top of the component.
    onMount(fn: () => void): void
    // Runs `fn` when the component is removed. A statement of its own at the
    // top of the component.
    onDestroy(fn: () => void): void
}

// `update()` in a component: writes what changed into the instance's elements.
export function update($: Context) {
    $.$bound?.update()
}

// A callback prop: after it runs, the component that passed it updates.
export function after<A extends unknown[]>(fn: (...args: A) => unknown, $: Context) {
    return (...args: A) => {
        fn(...args)
        $.$bound?.update()
    }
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
    // An element in another component's content calls the component that wrote it.
    let $ = el.owner
    for (let root = $ ? null : el.closest("[data-root]"); root && !$; root = root.parentElement?.closest("[data-root]") ?? null) {
        if (root.app?.$on[name]) $ = root.app
    }
    let action = $?.$on[name]
    if (!action) return console.warn(`No action ${name} for`, el)
    action($, e, el)
    $!.$bound?.update()
}

// --- Templates ---

// The templates with an element named by its `x`. One whose nodes are all
// found by their paths has none, and its copies aren't searched.
let named = new WeakSet<HTMLTemplateElement>()
let noX: Record<string, any> = {}

export function template(html: string) {
    let t = document.createElement("template")
    t.innerHTML = html
    if (t.content.querySelector("[x]")) named.add(t)
    return t
}

function xOf(t: HTMLTemplateElement, copy: ParentNode) {
    return named.has(t) ? getXElements(copy) : noX
}

// A copy of the template's one element, and the elements in it by their `x`.
export function clone(t: HTMLTemplateElement): [HTMLElement, Record<string, any>] {
    let root = document.importNode(t.content.firstElementChild!, true) as HTMLElement
    return [root, xOf(t, root)]
}

// Fills `host` with a copy of the template, for a component with more than
// one top-level element. Returns its elements by their `x`.
export function fill(host: Element, t: HTMLTemplateElement) {
    let content = document.importNode(t.content, true)
    let x = xOf(t, content)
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

// A lifted getter: given the context, and in a list the item and its index.
type Get = ($: Context, item?: any, index?: number) => any
// A template with its spec and the bindings it writes only once.
type Template = { t: HTMLTemplateElement, b: Spec, o?: Spec }
// A component (a function that makes it), or a template.
type Make = Get | Template

interface BlockSpec {
    create($: Context, at: Comment): { update(item?: unknown, index?: number): void }
}

// What a template's elements show, made once per template: [x name, what,
// value], [x name, "child", make] or [x name, block]. The name "" is the root.
// `what` is an attribute, a property (`value`, `checked`, `hidden`, ...),
// "text" for an element's text, or "data" for a text node that shares its
// element with other content. What's written once can also be a "slot", where
// the content given to the component goes, or an "owner": an element of that
// content with a handler, which calls the component that wrote it.
// A binding's node can also be named by its path from the root, the index of
// each child on the way, which the update follows when its value changes.
// A "data" node or a block's anchor with a path is in the template (a run of
// text and values, written whole, or a comment); one named by its `x` is a
// placeholder <template>, swapped for it.
export type Spec = ([string | number[], string, Get] | [string, BlockSpec] | [string, "owner"])[]

let unset = {}

// Writes the bindings that nothing can change, which the instance then
// forgets: what they read is never reassigned.
export function once($: Context, root: Element | null, x: Record<string, any>, spec: Spec, item?: unknown, index?: number) {
    for (let [at, what, get] of spec as [string | number[], string, Get][]) {
        let el = nodeAt(root, x, at)
        if (what === "owner") el.owner = $
        else if (what === "slot") {
            let content = get($) as Content | undefined
            content ? el.replaceWith(content.nodes) : el.remove()
        } else {
            // A text node with a path is in the template; one named by its
            // `x` is a placeholder, swapped for one.
            if (what === "data" && typeof at === "string") el = swap(el, document.createTextNode(""))
            set(el, what, get($, item, index))
        }
    }
}

// The node at `path` from `root`.
export function follow(root: Node, path: number[]) {
    let node = root
    for (let i of path) {
        node = node.firstChild!
        while (i--) node = node.nextSibling!
    }
    return node
}

// A spec's node: by its path from `root`, by its `x`, or "" for the root.
function nodeAt(root: Element | null, x: Record<string, any>, at: string | number[]) {
    return typeof at !== "string" ? follow(root!, at) : at ? x[at] : root
}

// One instance's elements for a spec, and the values last written to them.
// A node with a path isn't kept: the update finds it from the root, since
// holding a node costs its JS wrapper as well as the reference.
export class Bound {
    // Only what has no path: blocks, children and the nodes found by `x`, in
    // the spec's order.
    nodes: any[] = []
    // A value for each binding (not the blocks and children), in order.
    last: unknown[] = []

    constructor(readonly c: Context, readonly root: Element | null, x: Record<string, any>, readonly spec: Spec, item?: unknown, index?: number) {
        this.make(root, x, item, index)
        // Copied to their length: an array that's pushed to keeps room to
        // grow, about 16 elements, which an instance would carry.
        this.nodes = this.nodes.slice()
        this.last = this.last.slice()
    }

    private make(root: Element | null, x: Record<string, any>, item?: unknown, index?: number) {
        let { c, spec } = this
        for (let entry of spec) {
            let at = entry[0]
            if (entry.length === 2) {
                // With a path, the anchor is a comment in the template.
                let anchor = typeof at !== "string" ? follow(root!, at) as Comment : swap(nodeAt(root, x, at), document.createComment(""))
                this.nodes.push((entry[1] as BlockSpec).create(c, anchor))
                continue
            }
            if (entry[1] === "child") {
                let made = madeOf(entry[2](c, item, index))
                swap(nodeAt(root, x, at), made.root)
                this.nodes.push(made.bound ?? null)
                continue
            }
            // A node with a path isn't found here: the update finds it when
            // it writes it. A text node named by its `x` is a placeholder,
            // swapped for one.
            if (typeof at === "string") {
                let el = nodeAt(root, x, at)
                this.nodes.push(entry[1] === "data" ? swap(el, document.createTextNode("")) : el)
            }
            this.last.push(unset)
        }
    }

    update(item?: unknown, index?: number) {
        let { c, spec, nodes, last } = this
        // The next of `nodes` and of `last`.
        let n = 0, l = 0
        for (let entry of spec) {
            if (entry.length === 2 || entry[1] === "child") {
                nodes[n++]?.update(item, index)
                continue
            }
            let at = entry[0]
            let node = typeof at === "string" ? nodes[n++] : null
            let value = entry[2](c, item, index)
            if (value === last[l++]) continue
            last[l - 1] = value
            set(node ?? follow(this.root!, at as number[]), entry[1], value)
        }
    }
}

// The markup between a component's tags, made by the component that wrote it
// (`$`), with that component's bindings and handlers: the child shows it at
// `{props.children}`, and the writer updates it.
export class Content {
    nodes: DocumentFragment
    bound?: Bound

    constructor($: Context, spec: Template) {
        this.nodes = document.importNode(spec.t.content, true)
        let x = xOf(spec.t, this.nodes)
        if (spec.o) once($, null, x, spec.o)
        if (!spec.b.length) return
        this.bound = new Bound($, null, x, spec.b)
        this.bound.update()
    }

    update() {
        this.bound?.update()
    }
}

// A component with content: `make` makes it, given the content. What it
// returns keeps the content, for the writer to update.
export function withContent($: Context, spec: Template, make: (children: Content) => Element): Made {
    let content = new Content($, spec)
    return { root: make(content), bound: content }
}

// Puts `node` in place of a placeholder <template>, where its place in the
// template can't be counted.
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
    } else if (what === "innerHTML") {
        // An element's HTML, as it is: a string the app made, never user text.
        (node as Element).innerHTML = String(value ?? "")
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
    bound?: { update(item?: unknown, index?: number): void }
    // In a list, where it was last time.
    place?: number
}

// What a component's function made: its root, or that and its content.
function madeOf(made: Element | Made): Made {
    return made instanceof Element ? { root: made } : made
}

function build($: Context, make: Make, item?: unknown, index?: number): Made {
    if (typeof make === "function") return madeOf(make($, item, index))
    let [root, x] = clone(make.t)
    if (make.o) once($, root, x, make.o, item, index)
    if (!make.b.length) return { root }
    let bound = new Bound($, root, x, make.b, item, index)
    bound.update(item, index)
    return { root, bound }
}

// The components whose `$mount` hook has run. A component in a block of a
// fragment component, which fills a host already in the page, is mounted by
// the block, and then again by `mount(host)`.
let mountedAlready = new WeakSet<Context>()

// Runs the `$mount` hook of the components in `root` (once each), now that
// it's in the page.
export function mounted(root: Element) {
    for (let el of [root, ...root.querySelectorAll("[data-root]")]) {
        let $ = el.app
        if (!$?.$on.$mount || mountedAlready.has($)) continue
        mountedAlready.add($)
        $.$on.$mount($)
    }
}

function remove(made: Made) {
    for (let el of [made.root, ...made.root.querySelectorAll("[data-root]")]) {
        let $ = el.app
        $?.$on.$destroy?.($)
    }
    made.root.remove()
}

// {cond && <X/>}, {cond ? <X/> : <Y/>}
export function when(test: Get, yes?: Make, no?: Make): BlockSpec {
    return { create: ($, at) => new When($, at, test, yes, no) }
}

class When {
    shown?: Made
    showing?: boolean
    constructor(readonly c: Context, readonly at: Comment, readonly test: Get, readonly yes?: Make, readonly no?: Make) { }

    update(item?: unknown, index?: number) {
        let now = !!this.test(this.c, item, index)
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
// itself), in the list's order. `items`: its items have handlers that use
// them, so each one's root keeps its item and index.
export function each(list: Get, key: Get | null, make: Make, items = false): BlockSpec {
    return { create: ($, at) => new Each($, at, list, key, make, items) }
}

// The item and index of the list item `el` is in, for a handler there that
// uses them.
export function itemOf(el: Element): [any, number] {
    let at: Element | null = el
    while (at && !("$item" in at)) at = at.parentElement
    return at ? [at.$item, at.$index!] : [undefined, -1]
}

class Each {
    // What's shown, and the key of each, in the list's order.
    shown: Made[] = []
    keys: unknown[] = []
    constructor(readonly c: Context, readonly at: Comment, readonly list: Get, readonly key: Get | null, readonly make: Make, readonly items: boolean) { }

    // Keeps `one` and its index on its root, for its handlers (`itemOf`).
    private keep(made: Made, one: unknown, i: number) {
        made.root.$item = one
        made.root.$index = i
    }

    // The items with the same key in the same place as last time update where
    // they are, with no Map, so adding to the end of a long list touches only
    // what's new. From the first that differs, the rest are matched by key.
    update(item?: unknown, index?: number) {
        let { c, key, shown, keys } = this
        let i = 0
        let rest: unknown[] | null = null
        for (let one of this.list(c, item, index) as Iterable<unknown>) {
            if (rest) rest.push(one)
            else if (i < keys.length && keys[i] === (key ? key(c, one, i) : one)) {
                shown[i].bound?.update(one, i)
                if (this.items) this.keep(shown[i], one, i)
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
            let k = key ? key(c, one, i) : one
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
            if (this.items) this.keep(made, one, i)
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

// Shows a component in `host`: a component with one top-level element goes at
// the end of it; one with more fills it.
export function mount(host: Element, Component: (props: any, life: Life) => Element, props = {}) {
    // A compiled component takes the host as its second argument.
    let root = (Component as unknown as (props: any, host: Element) => Element)(props, host)
    if (root !== host) host.append(root)
    mounted(host)
}
