# tsx-context

The timer written as [tsx-action](../tsx-action)'s typed `.tsx` function
components, from the same source, compiled so that an instance holds no
closures. The compiler lifts each of a component's functions, and the code in
its markup, out to module level as plain functions, made once, that take an
instance's context first: `function toggle($) { ... }`. The context is one
plain object holding the component's variables. [tsx-class](../tsx-class) gets
the same saving by making the components classes. This gets it with functions,
without changing what you write.

The compiler is in [`compiler/`](compiler):
- [`compile.js`](compiler/compile.js) (about 950 lines) reads each file with
  TypeScript's parser, and asks its checker what each name refers to.
- [`vite-plugin.js`](compiler/vite-plugin.js) runs it before Vite's own TSX
  transform.
- [`runtime.ts`](compiler/runtime.ts) (about 420) is the code the compiled
  components call.
- [`jsx.d.ts`](compiler/jsx.d.ts) holds the types the markup is checked against.

```sh
npm start                       # Vite dev server
npm run check                   # typecheck everything, markup included
npm run build                   # to ../../dist/tsx-context
npm run show src/Timer.tsx      # print what a file's components compile to
```

## What you write

What tsx-action takes: a function at the top of a file whose last statement
returns JSX. It takes its props and its `Life`:

```tsx
import type { Life } from "../compiler/runtime.ts"
import Options from "./Options.tsx"

export default function Counter(props: { title: string }, { update }: Life) {
    let count = 0
    let open = false
    let items: { id: number, name: string }[] = []
    let addButton!: HTMLButtonElement

    function add() {
        count++
        items = [...items, { id: count, name: `Item ${count}` }]
        later()
    }

    // Not run from the markup, so it updates the component itself.
    function later() {
        setTimeout(() => {
            count = 0
            update()
            addButton.focus()
        }, 5000)
    }

    return <section>
        <h2>{props.title}: {count}</h2>
        <button ref={addButton} onclick={add} disabled={count >= 10}>Add</button>
        <button onclick={() => open = true}>Options</button>
        <ul>
            {items.map(item => <li key={item.id}>{item.name}</li>)}
        </ul>
        {open && <Options onClose={() => open = false} />}
    </section>
}
```

The markup means what it does in [tsx-action](../tsx-action#what-you-write).

## What it compiles to

```ts
import type { Life } from "../compiler/runtime.ts"
import Options from "./Options.tsx"

import { Bound, after, clone, each, follow, on, template, update, when } from "../compiler/runtime.ts"

on("click")

let $t0 = template(`<section data-root>\
<h2>: </h2>\
<button _click="add">Add</button>\
<button _click="click0">Options</button>\
<ul>\
<!---->\
</ul>\
<!---->\
</section>`)
let $t1 = template(`<li> </li>`)

let $b0 = [
    ["", "text", ($, item) => item.name],
]
let $b1 = [
    [[0,0], "data", $ => "" + (($.props.title) ?? "") + ": " + (($.count) ?? "")],
    [[1], "disabled", $ => $.count >= 10],
    [[3,0], each($ => $.items, ($, item) => item.id, { t: $t1, b: $b0 })],
    [[4], when($ => $.open, $ => Options({ onClose: after(() => $.open = false, $) }))],
]

function add($) {
    $.count++
    $.items = [...$.items, { id: $.count, name: `Item ${$.count}` }]
    later($)
}

// Not run from the markup, so it updates the component itself.
function later($) {
    setTimeout(() => {
        $.count = 0
        update($)
        $.addButton.focus()
    }, 5000)
}

function click0($) {
    return $.open = true
}

let $on0 = { add, click0 }

export default function Counter(props: { title: string }) {
    let $ = {
        $on: $on0,
        props: undefined,
        count: undefined,
        open: undefined,
        items: undefined,
        addButton: undefined,
        $bound: undefined,
    }
    $.props = props
    $.count = 0
    $.open = false
    $.items = []
    let [$root, $x] = clone($t0)
    $.addButton = follow($root, [1])
    $.$bound = new Bound($, $root, $x, $b1)
    $root.app = $
    $.$bound.update()
    return $root
}
```

- **The component's functions move out of it.** `function add() { ... }`
  becomes `function add($) { ... }` at module level, made once, and so does a
  `const f = () => ...`. A function takes the instance's context as its first
  argument, so it closes over nothing, and an instance keeps no function of
  its own.
- **The variables they read become fields of the context.** The checker says
  what each name refers to, so `count` in `add` becomes `$.count`, and a
  `count` declared somewhere else in it doesn't. A variable only the
  component's own statements read stays a local of the component. The context
  is one object literal with every field in it, so V8 keeps them all inside
  the object. A function reads and writes the fields themselves, never copies,
  so what it reads after a call is what the call left.
- **A call passes the context on.** `later()` becomes `later($)`. A function
  passed on as a value, `setTimeout(ring, ...)`, becomes
  `(...$a) => ring($, ...$a)`: a closure, made only there. A lifted function
  whose name the module already uses (an import, a global, another
  component's function) is renamed: `total$1`.
- **The markup's code is lifted too.** Each binding's getter is `$ => ...`,
  made once, in a spec like tsx-class's. A handler is an entry in the
  component's table (`$on0`), which the context holds; `onclick={add}` uses
  `add`, and code written in place becomes a function the compiler names
  (`click0`). One listener on the document per event type looks the name up and
  calls `$on0.add($, event, element)`.
- **A node is found by its place.** A spec entry names its node by its path
  from the template's root (`[3,0]`: the fourth child, then its first), which
  the update follows when the value changes, so an instance keeps only its
  root. A ref is found the same way when the instance is made
  (`follow($root, [1])`). Only a node whose place can't be counted (after a
  block, slot or component among its siblings, under an element the parser
  may rearrange, in content, or in a component with more than one root) gets
  an `x` attribute, and a copy of a template with none isn't searched for
  them.
- **Text and anchors are in the template.** A run of text and values, which
  the parser makes one text node of, is that node in the template, and its
  binding writes the whole run: `"" + $.props.title + ": " + $.count`. A run
  with no text of its own holds a space, so that there's a node, and so does
  an element whose only child is a value. A block's anchor is a comment
  (`<!---->`). Where the place can't be counted, or beside an entity (`&amp;`,
  whose parsed text isn't the source's), a value or a block is a placeholder
  `<template x>` instead, which the runtime swaps for its node.
- **What can't change is written once.** A binding that reads only literals,
  module constants and variables of the component that are never reassigned
  (such as `props`) goes in `$o0`, which `once(...)` writes and the instance
  doesn't keep. A run of text is written once only if all its values are, so
  `props.title` here, which shares its run with `count`, is read again with
  it. So does a binding in a list without a `key`, of what it reads
  only from the item, since an item there is its own key. The timer's label
  `for` and the title's `id` are written this way.
- **`update` and the hooks come from the runtime.** `update()` becomes
  `update($)`. `onMount(fn)` and `onDestroy(fn)` become the `$mount` and
  `$destroy` entries of the table.
- **The rest of the file comes through as written,** types and all. Vite strips
  the types afterwards.

## Content between a component's tags

As in tsx-class, a component can take markup between its tags, and show it
where it puts `{props.children}` (or a `children` destructured from its
props), declared as `children?: JSX.Children`:

```tsx
export function Help(props: { title?: string, children?: JSX.Children }) {
    return <div class="help" popover="">
        <h2>{props.title ?? "How this page works"}</h2>
        <div class="help-body">{props.children}</div>
    </div>
}

// In another component:
{total > 0 &&
    <Help>
        <p>Each team keeps its own players.</p>
        {!loggedIn && <LoginTip />}
        <button onclick={dismiss}>Got it</button>
    </Help>}
```

The content belongs to the component that wrote it: it's made from that
component's context, with its bindings and handlers, and it updates when that
component does. The child only says where it goes. It compiles to
`withContent($, { t, b, o }, $children => Help({ children: $children }))`: the
writer makes the content from its own template and specs, hands it to the
child, and keeps it to update. `{props.children}` is a "slot" entry the child
writes once, and an element in the content with a handler is an "owner"
entry, which points the listener at the writer.

Content can't hold a ref, and a component with content can't go in a list
item or in other content. `{props.children}` goes in once, outside any block.

## Good to know

- **Destructure the Life** (`{ update, onDestroy }: Life`), and call `onMount`
  and `onDestroy` as statements of their own at the top of the component. The
  compiler turns them into entries of the component's table, which is the same
  for every instance.
- **A component's functions can't use `arguments`,** which would have the
  context first. Nor can a component use the name `$`, which is the context's.
- **A list item can't hold another list or a ref.** A handler in one may use
  the item (`onclick={() => remove(item)}`): it's still lifted out once, and
  finds its item and index from the element it ran on (`itemOf`), which the
  list keeps on each item's root, only in a list that has such a handler. The
  checker tells the item from a name of the handler's own that looks the same
  (`players.filter(player => ...)`).
- **A handler written in place that only calls one of the component's
  functions is named for it** (`() => remove(item)` is `remove$0` in the
  markup and the table), else for its event (`click0`).
- **`innerHTML={html}` sets an element's HTML,** for an SVG made as a string.
  Nothing else goes between its tags, and the HTML is set as it is, so it's
  for strings the app makes, never user text.
- **Code outside a component mustn't add, remove or move nodes beside or above
  ones the component writes,** since a binding finds its node by its path from
  the component's root. Writing an element's own text or attributes is fine.
- **A closure that the component's code makes itself is still made for each
  instance.** `let stopAudio = () => { }` is one per timer, and so is each
  `onDelete` App passes to a timer, as in tsx-class.
- Otherwise, it's [tsx-action](../tsx-action#good-to-know): updates are
  explicit, `event.currentTarget` is the document, props are read once, a block
  holds one element or one component, and a `let` that changes needs widening
  (`let state = "stopped" as TimerState`).
- **An instance keeps about 1.0 KB of JavaScript per timer** (1,017 bytes),
  against 2.9 KB for tsx-action's closures and 1.0 KB for tsx-class's classes.
