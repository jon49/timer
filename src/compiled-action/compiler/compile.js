// Compiles a .xht component (a <script> and Malina-like markup) into a module
// written the way the _action timer is by hand: the markup becomes a
// <template>, the elements the code touches get an `x` attribute that
// getXElements collects, and event handlers become `_click="name"` attributes
// whose functions go on the root element's `app`. What the markup shows
// ({value}, attr={value}, {#if}, {#each}) becomes one list of bindings that
// `$update()` checks, writing only what changed.
//
// The markup:
//   {expr}                 text
//   name={expr}, {name}    an attribute, or `value`, `checked`, `hidden`, ...
//   @click={handler}       a function, or code to run, with `$event`
//   #name                  the element, as a variable in the script
//   {#if expr}...{:else}...{/if}
//   {#each list as item, i (key)}...{/each}
//   <Child prop={expr} @event={code} />   `$emit("event", detail)` in Child
// Whitespace between tags that breaks the line is dropped; text keeps its own.
// A block holds one element or one component. A component has one top-level
// element, unless it is only ever mounted (`mount(document.body, App)`).
//
// In the script, `export let name` is a prop. Code run from the markup updates
// the component afterwards; anything else (a timeout, a tick) calls `$update()`.
// `$onMount(fn)` runs when it's in the page, `$onDestroy(fn)` when it's removed.

import { basename } from "node:path"

const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])
const identifier = /^[A-Za-z_$][\w$]*$/
const arrow = /^(async\s+)?(\([^()]*\)|[\w$]+)\s*=>/

export function compile(source, { file = "Component.xht", runtime = "../compiler/runtime.ts" } = {}) {
    let fail = message => { throw new Error(`${file}: ${message}`) }
    let { script, markup } = splitScript(source)
    let { imports, body } = splitImports(script)
    let c = new Component(fail, source)
    let f = c.fragment(parse(markup, fail), "component")

    let fn = []
    fn.push(f.host ? `let $root = $host, $x = fill($host, $t${f.t})` : `let [$root, $x] = clone($t${f.t})`)
    if (f.refs.length) fn.push(`let ${f.refs.join(", ")}`)
    if (c.uses("$emit")) fn.push(`let $emit = (event, detail) => $props.$on?.[event]?.(detail)`)
    let mounts = c.uses("$onMount"), destroys = c.uses("$onDestroy")
    if (mounts) fn.push(`let $mounted = [], $onMount = fn => $mounted.push(fn)`)
    if (destroys) fn.push(`let $destroyed = [], $onDestroy = fn => $destroyed.push(fn)`)
    fn.push(...dedent(props(body)).split("\n"))
    fn.push("", ...f.children)
    fn.push(...c.updater("$update", f.bindings))
    let app = [...f.app, "$update"]
    if (mounts) app.push("$mount: () => $mounted.forEach(fn => fn())")
    if (destroys) app.push("$destroy: () => $destroyed.forEach(fn => fn())")
    fn.push(`$root.app = ${objectLiteral(app)}`, "$update()", "return $root")

    let name = basename(file).replace(/\..*$/, "").replace(/\W/g, "_")
    if (c.events.size) c.use("on")
    let out = [`import { ${[...c.runtime].sort().join(", ")} } from ${JSON.stringify(runtime)}`, ...imports, ""]
    if (c.events.size) out.push(`on(${[...c.events].map(e => JSON.stringify(e)).join(", ")})`, "")
    c.templates.forEach((html, i) => out.push(`let $t${i} = template(\`${html}\`)`))
    out.push("", `export default function ${name}($props = {}${f.host ? ", $host" : ""}) {`)
    out.push(...fn.flatMap(line => line.split("\n")).map(line => line && "    " + line), "}", "")
    return out.join("\n").replace(/\n{3,}/g, "\n\n")
}

class Component {
    constructor(fail, source) {
        this.fail = fail
        this.source = source
        this.templates = []
        this.events = new Set()
        this.runtime = new Set(["template"])
        this.counts = {}
    }

    uses(name) {
        return new RegExp(`\\${name}\\b`).test(this.source)
    }

    use(...names) {
        for (let name of names) this.runtime.add(name)
    }

    next(prefix) {
        let n = this.counts[prefix] ?? 0
        this.counts[prefix] = n + 1
        return `${prefix}${n}`
    }

    // `let name = updater(...)`, which writes the bindings that changed.
    updater(name, bindings) {
        if (!bindings.length) return [`let ${name} = () => { }`]
        this.use("updater")
        return [`let ${name} = updater(`, ...bindings.map(b => "    " + b.replace(/\n/g, "\n    ") + ","), ")"]
    }

    // A component's markup, or a block's: its template, and the code that
    // finds, fills and updates its elements.
    fragment(nodes, kind) {
        let content = trim(nodes)
        let tops = content.filter(n => !isSpace(n))
        let single = tops.length === 1 && tops[0].type === "element" && !tops[0].component
        if (kind === "block" && !single) this.fail("a block must hold one element or one component")
        let f = { refs: [], children: [], bindings: [], app: [], kind, host: !single }
        // Its template comes before those of the blocks in it.
        f.t = this.templates.push("") - 1
        let html
        if (single) {
            html = this.element(f, tops[0], true)
            this.use("clone")
        } else {
            html = this.nodes(f, content)
            this.use("fill")
        }
        this.templates[f.t] = escapeTemplate(html)
        return f
    }

    nodes(f, nodes) {
        let html = ""
        for (let node of nodes) {
            // Whitespace that breaks the line between tags goes, as _action's
            // page.ts drops it: the browser would keep each as a text node.
            if (node.type === "text") html += isLineBreak(node) ? "" : node.value
            else if (node.type === "expr") {
                let x = this.next("t")
                this.use("text")
                f.bindings.push(`[text($x.${x}), "text", () => ${node.code}]`)
                html += `<template x="${x}"></template>`
            } else if (node.type === "element" && node.component) {
                let x = this.next("c")
                this.use("child")
                f.children.push(`child($x.${x}, ${this.call(node)})`)
                html += `<template x="${x}"></template>`
            } else if (node.type === "element") {
                html += this.element(f, node, false)
            } else if (node.type === "if") {
                let x = this.next("b")
                this.use("when", "anchor")
                let args = [`anchor($x.${x})`, `() => ${node.test}`, this.block(node.yes)]
                if (node.no) args.push(this.block(node.no))
                f.bindings.push(`when(${args.join(", ")})`)
                html += `<template x="${x}"></template>`
            } else if (node.type === "each") {
                let x = this.next("b")
                this.use("each", "anchor")
                let params = node.index ? `${node.pattern}, ${node.index}` : node.pattern
                // Without a key, an item is its own key.
                let key = node.key ? `(${params}) => ${node.key}` : "$item => $item"
                f.bindings.push(`each(anchor($x.${x}), () => ${node.list}, ${key}, ${this.block(node.children, node)})`)
                html += `<template x="${x}"></template>`
            }
        }
        return html
    }

    element(f, node, isRoot) {
        let ref = node.attrs.find(a => a.kind === "ref")
        let kids = node.children.filter(n => !isSpace(n))
        let soleText = kids.length === 1 && kids[0].type === "expr"
        let dynamic = soleText || node.attrs.some(a => a.kind === "dynamic")
        let x = null
        if (!isRoot && (ref || dynamic)) {
            // Named by its ref, else its name attribute, else a number.
            let named = node.attrs.find(a => a.kind === "static" && a.name === "name")?.value
            this.named ??= new Set()
            x = ref ? ref.name
                : named && identifier.test(named) && !this.named.has(named) ? named
                : this.next("e")
            this.named.add(x)
        }
        let js = isRoot ? "$root" : ref ? ref.name : `$x.${x}`
        if (ref) f.refs.push(isRoot ? `${ref.name} = $root` : `${ref.name} = $x.${x}`)

        let attrs = []
        if (x) attrs.push(`x="${x}"`)
        for (let a of node.attrs) {
            if (a.kind === "static") attrs.push(a.value === true ? a.name : `${a.name}="${a.value.replace(/"/g, "&quot;")}"`)
            else if (a.kind === "dynamic") f.bindings.push(`[${js}, ${JSON.stringify(a.name)}, () => ${a.code}]`)
            else if (a.kind === "event") attrs.push(`_${a.name}="${this.handler(f, a.name, a.code)}"`)
        }
        let inner = ""
        if (soleText) f.bindings.push(`[${js}, "text", () => ${kids[0].code}]`)
        else inner = this.nodes(f, node.children)
        if (isRoot && (f.kind === "component" || f.app.length)) attrs.unshift("data-root")
        let open = `<${node.tag}${attrs.map(a => " " + a).join("")}>`
        return voidTags.has(node.tag) ? open : `${open}${inner}</${node.tag}>`
    }

    // The name of the app's function for this handler, adding it to the app.
    handler(f, event, code) {
        this.events.add(event)
        if (identifier.test(code)) {
            if (!f.app.includes(code)) f.app.push(code)
            return code
        }
        let name = this.next(event)
        f.app.push(`${name}: ${handlerFunction(code)}`)
        return name
    }

    // A child component: props from its attributes, and its events, after
    // which this component updates.
    call(node) {
        let props = [], on = []
        for (let a of node.attrs) {
            if (a.kind === "static") props.push(`${key(a.name)}: ${JSON.stringify(a.value)}`)
            else if (a.kind === "dynamic") props.push(a.name === a.code ? a.name : `${key(a.name)}: ${a.code}`)
            else if (a.kind === "event") on.push(`${key(a.name)}: ${handlerFunction(a.code, "$update()")}`)
            else this.fail(`<${node.tag}> can't take #${a.name}`)
        }
        if (node.children.some(n => !isSpace(n))) this.fail(`<${node.tag}> can't hold content`)
        if (on.length) props.push(`$on: { ${on.join(", ")} }`)
        return `${node.tag}(${props.length ? `{ ${props.join(", ")} }` : ""})`
    }

    // A block's content: a function that makes a component, or an element
    // with what it needs to update, and for {#each} to take a new item.
    block(nodes, each) {
        let tops = nodes.filter(n => !isSpace(n))
        let params = each ? (each.index ? `${each.pattern}, ${each.index}` : each.pattern) : ""
        if (tops.length === 1 && tops[0].type === "element" && tops[0].component) {
            return `(${params}) => ${this.call(tops[0])}`
        }
        let f = this.fragment(nodes, "block")
        let lines = [`let [$root, $x] = clone($t${f.t})`]
        if (f.refs.length) lines.push(`let ${f.refs.join(", ")}`)
        lines.push(...f.children)
        let result = ["root: $root"]
        if (f.bindings.length) {
            lines.push(...this.updater("update", f.bindings))
            result.push("update")
        }
        if (f.app.length) lines.push(`$root.app = ${objectLiteral([...f.app, "$update"])}`)
        if (f.bindings.length) lines.push("update()")
        // A keyed item can change while its key stays the same.
        if (each && f.bindings.length && (each.key || each.index)) {
            let set = [`(${each.pattern} = $item)`]
            if (each.index) set.push(`${each.index} = $index`)
            result.push(`set: ($item${each.index ? ", $index" : ""}) => { ${set.join("; ")} }`)
        }
        lines.push(`return { ${result.join(", ")} }`)
        return `(${params}) => {\n${lines.map(l => "    " + l).join("\n")}\n}`
    }
}

function handlerFunction(code, after) {
    let then = after ? `; ${after}` : ""
    if (identifier.test(code) || /^[\w$.]+$/.test(code)) return after ? `$event => { ${code}($event)${then} }` : `$event => ${code}($event)`
    if (arrow.test(code)) return after ? `$event => { (${code})($event)${then} }` : code
    let param = /\$event\b/.test(code) ? "$event" : "()"
    return `${param} => { ${code}${then} }`
}

function objectLiteral(entries) {
    let one = `{ ${entries.join(", ")} }`
    if (one.length <= 80 && !one.includes("\n")) return one
    return `{\n${entries.map(e => "    " + e.replace(/\n/g, "\n    ") + ",").join("\n")}\n}`
}

function key(name) {
    return identifier.test(name) ? name : JSON.stringify(name)
}

function isSpace(node) {
    return node.type === "text" && !node.value.trim()
}

function isLineBreak(node) {
    return isSpace(node) && node.value.includes("\n")
}

function trim(nodes) {
    let out = nodes.slice()
    while (out.length && isSpace(out[0])) out.shift()
    while (out.length && isSpace(out.at(-1))) out.pop()
    return out
}

function escapeTemplate(html) {
    return html.replace(/[\\`]|\$\{/g, m => "\\" + m)
}

function dedent(code) {
    let lines = code.replace(/^\s*\n|\s+$/g, "").split("\n")
    let pad = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length))
    return lines.map(l => l.slice(pad)).join("\n")
}

// --- The script ---

function splitScript(source) {
    let m = /<script\b[^>]*>([\s\S]*?)<\/script>/.exec(source)
    if (!m) return { script: "", markup: source }
    return { script: m[1], markup: source.slice(0, m.index) + source.slice(m.index + m[0].length) }
}

function splitImports(script) {
    let imports = []
    let body = script.replace(/^[ \t]*import\b[^"'`]*?["'][^"'\n]+["'][ \t]*;?[ \t]*$/gm, m => {
        imports.push(m.trim())
        return ""
    })
    return { imports, body }
}

// `export let name` is the prop `name`, or its default.
function props(body) {
    return body.replace(/^([ \t]*)export\s+let\s+([\w$]+)\s*(?:=\s*(.+?))?;?[ \t]*$/gm,
        (_, pad, name, value) => `${pad}let ${name} = $props.${name}${value ? ` ?? ${value}` : ""}`)
}

// --- The markup ---

function parse(src, fail) {
    let i = 0
    let root = { type: "root", children: [] }
    let stack = [root]
    let top = () => stack.at(-1)
    let add = node => {
        let t = top()
        ;(t.type === "if" ? (t.no ?? t.yes) : t.children).push(node)
    }

    while (i < src.length) {
        if (src.startsWith("<!--", i)) {
            let end = src.indexOf("-->", i)
            if (end < 0) fail("unclosed comment")
            i = end + 3
        } else if (src.startsWith("</", i)) {
            let m = /^<\/([\w-]+)\s*>/.exec(src.slice(i))
            if (!m) fail(`bad closing tag at ${i}`)
            let open = stack.pop()
            if (open.type !== "element" || open.tag !== m[1]) fail(`</${m[1]}> closes ${describe(open)}`)
            i += m[0].length
        } else if (src[i] === "<" && /[A-Za-z]/.test(src[i + 1])) {
            i = parseTag(src, i, add, stack, fail)
        } else if (src[i] === "{") {
            let [code, end] = readBraces(src, i, fail)
            i = end
            code = code.trim()
            if (code.startsWith("#if ")) {
                let node = { type: "if", test: code.slice(4).trim(), yes: [], no: null }
                add(node)
                stack.push(node)
            } else if (code === ":else") {
                if (top().type !== "if") fail("{:else} outside {#if}")
                top().no = []
            } else if (code === "/if" || code === "/each") {
                let open = stack.pop()
                if (open.type !== code.slice(1)) fail(`{${code}} closes ${describe(open)}`)
            } else if (code.startsWith("#each ")) {
                let node = { type: "each", ...parseEach(code.slice(6).trim(), fail), children: [] }
                add(node)
                stack.push(node)
            } else {
                add({ type: "expr", code })
            }
        } else {
            let end = i + 1
            while (end < src.length && src[end] !== "{" && !(src[end] === "<" && /[A-Za-z/!]/.test(src[end + 1]))) end++
            add({ type: "text", value: src.slice(i, end) })
            i = end
        }
    }
    if (stack.length > 1) fail(`${describe(top())} is never closed`)
    return root.children
}

function describe(node) {
    return node.type === "element" ? `<${node.tag}>` : node.type === "root" ? "nothing" : `{#${node.type}}`
}

function parseTag(src, i, add, stack, fail) {
    let tag = /^<([A-Za-z][\w-]*)/.exec(src.slice(i))[1]
    i += tag.length + 1
    let node = { type: "element", tag, attrs: [], children: [], component: /^[A-Z]/.test(tag) }
    for (;;) {
        while (/\s/.test(src[i])) i++
        if (i >= src.length) fail(`<${tag}> is never closed`)
        if (src.startsWith("/>", i)) {
            add(node)
            return i + 2
        }
        if (src[i] === ">") {
            add(node)
            if (!voidTags.has(tag)) stack.push(node)
            return i + 1
        }
        if (src[i] === "{") {
            let [code, end] = readBraces(src, i, fail)
            code = code.trim()
            if (!identifier.test(code)) fail(`{${code}} on <${tag}> must be a name`)
            node.attrs.push({ kind: "dynamic", name: code, code })
            i = end
            continue
        }
        let m = /^([@#]?)([^\s=>/]+)/.exec(src.slice(i))
        if (!m) fail(`bad attribute in <${tag}>`)
        i += m[0].length
        let [, sigil, name] = m
        if (sigil === "#") {
            node.attrs.push({ kind: "ref", name })
            continue
        }
        let value = true, code = null
        if (src[i] === "=") {
            i++
            if (src[i] === "{") {
                let [inner, end] = readBraces(src, i, fail)
                code = inner.trim()
                i = end
            } else if (src[i] === '"' || src[i] === "'") {
                let end = src.indexOf(src[i], i + 1)
                value = src.slice(i + 1, end)
                i = end + 1
            } else {
                let v = /^[^\s>]+/.exec(src.slice(i))[0]
                value = v
                i += v.length
            }
        }
        if (sigil === "@") {
            if (code == null) fail(`@${name} on <${tag}> needs {code}`)
            node.attrs.push({ kind: "event", name, code })
        } else if (code != null) {
            node.attrs.push({ kind: "dynamic", name, code })
        } else {
            node.attrs.push({ kind: "static", name, value })
        }
    }
}

// `list as item`, `list as item, i`, `list as [a, b] (a)`.
function parseEach(code, fail) {
    let m = /^([\s\S]+?)\s+as\s+([\s\S]+)$/.exec(code)
    if (!m) fail(`{#each ${code}} needs "as"`)
    let list = m[1], rest = m[2].trim(), key = null
    let k = /\(([^()]*(?:\([^()]*\)[^()]*)*)\)$/.exec(rest)
    if (k && rest[k.index - 1] !== undefined && /\s/.test(rest[k.index - 1])) {
        key = k[1].trim()
        rest = rest.slice(0, k.index).trim()
    }
    let depth = 0, comma = -1
    for (let j = 0; j < rest.length; j++) {
        if ("[{(".includes(rest[j])) depth++
        else if ("]})".includes(rest[j])) depth--
        else if (rest[j] === "," && depth === 0) comma = j
    }
    let pattern = comma < 0 ? rest : rest.slice(0, comma).trim()
    let index = comma < 0 ? null : rest.slice(comma + 1).trim()
    return { list, pattern, index, key }
}

// The code between `{` at i and its `}`, past strings and template literals.
function readBraces(src, i, fail) {
    let start = i, depth = 0
    for (; i < src.length; i++) {
        let c = src[i]
        if (c === '"' || c === "'") {
            for (i++; i < src.length && src[i] !== c; i++) if (src[i] === "\\") i++
        } else if (c === "`") {
            for (i++; i < src.length && src[i] !== "`"; i++) {
                if (src[i] === "\\") i++
                else if (src[i] === "$" && src[i + 1] === "{") i = readBraces(src, i + 1, fail)[1] - 1
            }
        } else if (c === "{") {
            depth++
        } else if (c === "}" && --depth === 0) {
            return [src.slice(start + 1, i), i + 1]
        }
    }
    fail(`unclosed { at ${start}`)
}
