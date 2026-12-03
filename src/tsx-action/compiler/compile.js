// Compiles the components in a .tsx file into code written the way the
// _action timer is by hand: the markup becomes a <template>, the elements the
// code touches get an `x` attribute that getXElements collects, and event
// handlers become `_click="name"` attributes whose functions go on the root
// element's `app`. What the markup shows becomes one list of bindings that
// `update()` checks, writing only what changed. The rest of the file, and
// every expression in the markup, is left as it was written; Vite strips the
// types afterwards.
//
// A component is a function at the top of the file whose last statement
// returns JSX:
//
//   export default function Timer(props: { id: number }, { update, onMount, onDestroy }: Life) {
//       let clock!: HTMLButtonElement
//       return <article>
//           <button ref={clock} onclick={toggle} hidden={busy}>{label}</button>
//           {open && <Settings onClose={() => open = false} />}
//           {items.map(item => <li key={item.id}>{item.name}</li>)}
//       </article>
//   }
//
// - `name={expr}` sets an attribute or property, `{expr}` text.
// - `onclick={handler}` (lowercase) is a DOM event: `handler(event, element)`.
//   It's read once, when the component is made.
// - `ref={variable}` puts the element in the variable.
// - `{cond && <X/>}`, `{cond ? <X/> : <Y/>}` and `{list.map(x => <X key={...}/>)}`
//   are blocks. A block holds one element or one component.
// - On a component, an `onSomething={fn}` prop updates this component after
//   `fn` runs. Props are read once, when the component is made.
// - A component has one top-level element, or a <>fragment</> if it is only
//   ever mounted (`mount(document.body, App)`).
// - Code run from the markup updates the component afterwards; anything else
//   (a timeout, a tick) calls `update()`.
//
// JSX anywhere else is an error, since nothing would compile it.

import ts from "typescript"

const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])
const identifier = /^[A-Za-z_$][\w$]*$/
// A line break in a template literal's source, after a backslash, adds nothing to the string.
const lineBreak = "\u0000"


export function compile(source, { file = "Component.tsx", runtime = "../compiler/runtime.ts" } = {}) {
    let sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    let m = new Module(sf, file)
    let edits = []
    for (let statement of sf.statements) {
        if (!ts.isFunctionDeclaration(statement) || !statement.body) continue
        let last = statement.body.statements.at(-1)
        if (last && ts.isReturnStatement(last) && last.expression && isJsx(unparen(last.expression))) {
            m.component(statement, last, edits)
        }
    }
    let visit = node => {
        if (isJsx(node) && !m.consumed.has(node)) m.fail(node, "JSX only goes in what a component returns")
        ts.forEachChild(node, visit)
    }
    visit(sf)
    if (!m.templates.length) return source

    if (m.events.size) m.use("on")
    let header = [`import { ${[...m.runtime].sort().join(", ")} } from ${JSON.stringify(runtime)}`, ""]
    if (m.events.size) header.push(`on(${[...m.events].map(e => JSON.stringify(e)).join(", ")})`, "")
    m.templates.forEach((html, i) => header.push(`let $t${i} = template(\`${html}\`)`))
    let imports = sf.statements.filter(ts.isImportDeclaration)
    let at = imports.length ? imports.at(-1).end : 0
    edits.push([at, at, (at ? "\n\n" : "") + header.join("\n") + (at ? "" : "\n\n")])

    let out = source
    for (let [start, end, text] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + text + out.slice(end)
    return out
}

class Module {
    constructor(sf, file) {
        this.sf = sf
        this.file = file
        this.templates = []
        this.events = new Set()
        this.runtime = new Set(["template"])
        this.counts = {}
        this.consumed = new Set()
    }

    fail(node, message) {
        let { line, character } = this.sf.getLineAndCharacterOfPosition(node.getStart(this.sf))
        throw new Error(`${this.file}:${line + 1}:${character + 1}: ${message}`)
    }

    text(node) {
        return node.getText(this.sf)
    }

    use(...names) {
        for (let name of names) this.runtime.add(name)
    }

    next(prefix) {
        let n = this.counts[prefix] ?? 0
        this.counts[prefix] = n + 1
        return `${prefix}${n}`
    }

    // Rewrites a component: it takes its Life as `$life`, and its `return <JSX>`
    // becomes the code that makes and updates its element.
    component(fn, ret, edits) {
        this.use("life")
        let params = fn.parameters
        if (params.length > 2) this.fail(params[2], "a component takes its props and its Life")
        let bodyIndent = indentOf(this.sf.text, ret.getStart(this.sf))
        if (params.length === 2) {
            let p = params[1]
            if (p.initializer) this.fail(p, "a component's Life has no default")
            edits.push([p.getStart(this.sf), p.end, "$life = life()"])
            let type = p.type ? `: ${this.text(p.type)}` : ""
            let open = fn.body.getStart(this.sf) + 1
            edits.push([open, open, `\n${bodyIndent}let ${this.text(p.name)}${type} = $life`])
        } else if (params.length === 1) {
            edits.push([params[0].end, params[0].end, ", $life = life()"])
        } else {
            edits.push([params.pos, params.pos, "$props, $life = life()"])
        }

        let jsx = unparen(ret.expression)
        let nodes = ts.isJsxFragment(jsx) ? this.children(jsx) : [this.element(jsx)]
        let f = this.fragment(nodes, "component")
        let lines = []
        lines.push(f.host ? `let $root = $life.host, $x = fill($root, $t${f.t})` : `let [$root, $x] = clone($t${f.t})`)
        lines.push(...f.refs, ...f.children)
        let bindings = this.updater("$update", f.bindings)
        bindings[0] = bindings[0].replace("let $update = ", "let $update = $life.$update = ")
        lines.push(...bindings)
        lines.push(`$root.app = Object.assign($life, ${objectLiteral(f.app)})`, "$update()", "return $root")
        edits.push([ret.getStart(this.sf), ret.end, lines.flatMap(l => l.split("\n")).join("\n" + bodyIndent)])
    }

    // --- JSX into nodes ---

    element(node) {
        this.consumed.add(node)
        let open = ts.isJsxElement(node) ? node.openingElement : node
        let tag = this.text(open.tagName)
        let component = /^[A-Z]/.test(tag)
        let attrs = [], key = null
        for (let p of open.attributes.properties) {
            if (ts.isJsxSpreadAttribute(p)) this.fail(p, "{...spread} can't be compiled")
            let name = this.text(p.name)
            let init = p.initializer
            if (!init) {
                attrs.push({ kind: "static", name, value: true })
                continue
            }
            if (ts.isStringLiteral(init)) {
                attrs.push({ kind: "static", name, value: this.text(init).slice(1, -1) })
                continue
            }
            if (!init.expression) this.fail(p, `${name}={} is empty`)
            let code = this.text(init.expression)
            if (name === "key") key = code
            else if (name === "ref") {
                if (component || !identifier.test(code)) this.fail(p, "ref={variable} goes on an element")
                attrs.push({ kind: "ref", name: code })
            } else if (!component && /^on[a-z]/.test(name)) attrs.push({ kind: "event", name: name.slice(2), code })
            else attrs.push({ kind: "dynamic", name, code })
        }
        let children = ts.isJsxElement(node) ? this.children(node) : []
        return { type: "element", tag, attrs, children, component, key, node }
    }

    children(parent) {
        if (ts.isJsxFragment(parent)) this.consumed.add(parent)
        let nodes = []
        for (let child of parent.children) {
            if (ts.isJsxText(child)) {
                let value = cleanText(child.text)
                if (value) nodes.push({ type: "text", value })
                // Where JSX drops a line break, the template's source breaks its line.
                else if (/\n/.test(child.text)) nodes.push({ type: "text", value: lineBreak })
            } else if (ts.isJsxExpression(child)) {
                if (child.expression) nodes.push(...this.expression(unparen(child.expression)))
            } else if (ts.isJsxFragment(child)) {
                nodes.push(...this.children(child))
            } else {
                nodes.push(this.element(child))
            }
        }
        return nodes
    }

    // `{...}` in the markup: a block, or text.
    expression(e) {
        if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) {
            return [{ type: "text", value: e.text.replace(/&/g, "&amp;").replace(/</g, "&lt;") }]
        }
        if (isJsx(e)) return ts.isJsxFragment(e) ? this.children(e) : [this.element(e)]
        if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && isJsx(unparen(e.right))) {
            return [{ type: "if", test: this.text(e.left), yes: this.side(e.right), no: null }]
        }
        if (ts.isConditionalExpression(e) && (isJsx(unparen(e.whenTrue)) || isJsx(unparen(e.whenFalse)))) {
            let yes = this.side(e.whenTrue), no = this.side(e.whenFalse)
            let test = this.text(e.condition)
            if (!yes) return [{ type: "if", test: `!(${test})`, yes: no, no: null }]
            return [{ type: "if", test, yes, no }]
        }
        let each = this.map(e)
        if (each) return [each]
        return [{ type: "expr", code: this.text(e) }]
    }

    // One side of `&&` or `? :`: JSX, or nothing (null, undefined, false).
    side(e) {
        e = unparen(e)
        if (isJsx(e)) return ts.isJsxFragment(e) ? this.children(e) : [this.element(e)]
        if (e.kind === ts.SyntaxKind.NullKeyword || e.kind === ts.SyntaxKind.FalseKeyword
            || (ts.isIdentifier(e) && e.text === "undefined")) return null
        this.fail(e, "a block's other side is JSX or null")
    }

    // `list.map((item, i) => <X key={...} />)`
    map(e) {
        if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || e.expression.name.text !== "map") return
        let fn = e.arguments[0]
        if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return
        let body = fn.body
        if (ts.isBlock(body)) {
            let only = body.statements.length === 1 && body.statements[0]
            body = only && ts.isReturnStatement(only) && only.expression
            if (!body) return
        }
        body = unparen(body)
        if (!isJsx(body) || ts.isJsxFragment(body)) return
        let item = this.element(body)
        let [pattern, index] = fn.parameters
        if (!pattern) this.fail(fn, "list.map(item => ...) needs its item")
        return {
            type: "each",
            list: this.text(e.expression.expression),
            pattern: this.text(pattern.name),
            index: index ? this.text(index.name) : null,
            key: item.key,
            children: [item],
        }
    }

    // --- Nodes into code ---

    // `let name = updater(...)`, which writes the bindings that changed.
    updater(name, bindings) {
        if (!bindings.length) return [`let ${name} = () => { }`]
        this.use("updater")
        return [`let ${name} = updater(`, ...bindings.map(b => "    " + b.replace(/\n/g, "\n    ") + ","), ")"]
    }

    // A component's markup, or a block's: its template, and the code that
    // finds, fills and updates its elements.
    fragment(nodes, kind) {
        let single = nodes.length === 1 && nodes[0].type === "element" && !nodes[0].component
        if (kind === "block" && !single) this.fail(nodes[0]?.node ?? this.sf, "a block holds one element or one component")
        let f = { refs: [], children: [], bindings: [], app: [], kind, host: !single, named: new Set() }
        // Its template comes before those of the blocks in it.
        f.t = this.templates.push("") - 1
        let html
        if (single) {
            html = this.html(f, nodes[0], true)
            this.use("clone")
        } else {
            html = this.nodes(f, nodes)
            this.use("fill")
        }
        this.templates[f.t] = html.replace(/[\\`]|\$\{/g, m => "\\" + m).replaceAll(lineBreak, "\\\n")
        return f
    }

    nodes(f, nodes) {
        let html = ""
        for (let node of nodes) {
            if (node.type === "text") html += node.value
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
                html += this.html(f, node, false)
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

    html(f, node, isRoot) {
        let ref = node.attrs.find(a => a.kind === "ref")
        let soleText = node.children.length === 1 && node.children[0].type === "expr"
        let dynamic = soleText || node.attrs.some(a => a.kind === "dynamic")
        let x = null
        if (!isRoot && (ref || dynamic)) {
            // Named by its ref, else its name attribute, else a number.
            let named = node.attrs.find(a => a.kind === "static" && a.name === "name")?.value
            x = ref ? ref.name
                : named && identifier.test(named) && !f.named.has(named) ? named
                : this.next("e")
            f.named.add(x)
        }
        let js = isRoot ? "$root" : `$x.${x}`
        if (ref) f.refs.push(`${ref.name} = ${js}`)

        let attrs = []
        if (x) attrs.push(`x="${x}"`)
        for (let a of node.attrs) {
            if (a.kind === "static") attrs.push(a.value === true ? a.name : `${a.name}="${a.value.replace(/"/g, "&quot;")}"`)
            else if (a.kind === "dynamic") f.bindings.push(`[${js}, ${JSON.stringify(a.name)}, () => ${a.code}]`)
            else if (a.kind === "event") attrs.push(`_${a.name}="${this.handler(f, a.name, a.code)}"`)
        }
        let inner = ""
        if (soleText) f.bindings.push(`[${js}, "text", () => ${node.children[0].code}]`)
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
        f.app.push(`${name}: ${code}`)
        return name
    }

    // A child component, with the props from its attributes. After an
    // `onSomething` prop runs, this component updates.
    call(node) {
        let props = []
        for (let a of node.attrs) {
            if (a.kind === "static") props.push(`${key(a.name)}: ${JSON.stringify(a.value)}`)
            else if (/^on[A-Z]/.test(a.name)) {
                this.use("after")
                props.push(`${key(a.name)}: after(${a.code}, $life)`)
            } else props.push(a.name === a.code ? a.name : `${key(a.name)}: ${a.code}`)
        }
        if (node.children.length) this.fail(node.node, `<${node.tag}> can't hold content`)
        return `${node.tag}(${props.length ? `{ ${props.join(", ")} }` : "{}"})`
    }

    // A block's content: a function that makes a component, or an element
    // with what it needs to update, and for a keyed list to take a new item.
    block(nodes, each) {
        let params = each ? (each.index ? `${each.pattern}, ${each.index}` : each.pattern) : ""
        if (nodes.length === 1 && nodes[0].type === "element" && nodes[0].component) {
            return `(${params}) => ${this.call(nodes[0])}`
        }
        let f = this.fragment(nodes, "block")
        let lines = [`let [$root, $x] = clone($t${f.t})`, ...f.refs, ...f.children]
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
        return `(${params}) => {\n${lines.map(l => "    " + l.replace(/\n/g, "\n    ")).join("\n")}\n}`
    }
}

function isJsx(node) {
    return ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)
}

function unparen(node) {
    while (ts.isParenthesizedExpression(node)) node = node.expression
    return node
}

// JSX's rule for text: lines are trimmed and joined with a space, and
// whitespace that holds a line break goes.
function cleanText(text) {
    let lines = text.split(/\r\n|\n|\r/)
    let lastFull = Math.max(0, lines.findLastIndex(line => /[^ \t]/.test(line)))
    let out = ""
    lines.forEach((line, i) => {
        let t = line.replace(/\t/g, " ")
        if (i > 0) t = t.replace(/^ +/, "")
        if (i < lines.length - 1) t = t.replace(/ +$/, "")
        if (!t) return
        out += i === lastFull ? t : t + " "
    })
    return out
}

function indentOf(text, pos) {
    let start = text.lastIndexOf("\n", pos - 1) + 1
    return text.slice(start, pos).match(/^\s*/)[0]
}

function objectLiteral(entries) {
    let one = `{ ${entries.join(", ")} }`
    if (one.length <= 80 && !one.includes("\n")) return one
    return `{\n${entries.map(e => "    " + e.replace(/\n/g, "\n    ") + ",").join("\n")}\n}`
}

function key(name) {
    return identifier.test(name) ? name : JSON.stringify(name)
}
