# tsx-closure

The timer written as [tsx-action](../tsx-action)'s typed `.tsx` function
components, from the same source, compiled so that an instance holds no
closures. The compiler lifts each of a component's functions, and the code in
its markup, out to module level as `(context) => (...args) => ...`: made once,
and given an instance's context when it runs. The context is one plain object
holding the component's variables. [tsx-class](../tsx-class) gets the same
saving by making the components classes. This gets it with functions, without
changing what you write.

The compiler is in [`compiler/`](compiler):
- [`compile.js`](compiler/compile.js) (about 850 lines) reads each file with
  TypeScript's parser, and asks its checker what each name refers to.
- [`vite-plugin.js`](compiler/vite-plugin.js) runs it before Vite's own TSX
  transform.
- [`runtime.ts`](compiler/runtime.ts) (about 330) is the code the compiled
  components call.
- [`jsx.d.ts`](compiler/jsx.d.ts) holds the types the markup is checked against.

```sh
npm start                       # Vite dev server
npm run check                   # typecheck everything, markup included
npm run build                   # to ../../dist/tsx-closure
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

import { Bound, after, clone, each, on, once, template, update, when } from "../compiler/runtime.ts"

on("click")

let $t0 = template(`<section data-root>\
<h2><template x="t0"></template>: <template x="t1"></template></h2>\
<button x="addButton" _click="add">Add</button>\
<button _click="click0">Options</button>\
<ul>\
<template x="b0"></template>\
</ul>\
<template x="b1"></template>\
</section>`)
let $t1 = template(`<li></li>`)

let $b0 = [
    ["", "text", ($, item) => item.name],
]
let $b1 = [
    ["t1", "data", $ => $.count],
    ["addButton", "disabled", $ => $.count >= 10],
    ["b0", each($ => $.items, ($, item) => item.id, { t: $t1, b: $b0 })],
    ["b1", when($ => $.open, $ => Options({ onClose: after(() => $.open = false, $) }))],
]
let $o0 = [
    ["t0", "data", $ => $.props.title],
]

function add($) {
    return () => {
        $.count++
        $.items = [...$.items, { id: $.count, name: `Item ${$.count}` }]
        later($)()
    }
}

// Not run from the markup, so it updates the component itself.
function later($) {
    return () => {
        setTimeout(() => {
            $.count = 0
            update($)()
            $.addButton.focus()
        }, 5000)
    }
}

function click0($) {
    return () => $.open = true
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
    $.addButton = $x.addButton
    once($, $root, $x, $o0)
    $.$bound = new Bound($, $root, $x, $b1)
    $root.app = $
    $.$bound.update()
    return $root
}
```

- **The component's functions move out of it.** `function add() { ... }`
  becomes `function add($) { return () => { ... } }` at module level, made once.
  It closes over nothing but the context it's given, so the closure it returns
  is made when it's called and dropped after it runs. A `const f = () => ...`
  goes the same way.
- **The variables they read become fields of the context.** The checker says
  what each name refers to, so `count` in `add` becomes `$.count`, and a
  `count` declared somewhere else in it doesn't. A variable only the component's
  own statements read stays a local of the component. The context is one
  object literal with every field in it, so V8 keeps them all inside the object.
- **A function's name becomes the function, given the context.** A call
  `later()` becomes `later($)()`, and a reference passed on, `setTimeout(ring,
  ...)`, becomes `ring($)`, which is why the lifted form is curried. A lifted
  function whose name the module already uses (an import, a global, another
  component's function) is renamed: `total$1`.
- **The markup's code is lifted too.** Each binding's getter is `$ =>
  ...`, made once, in a spec like tsx-class's. A handler is an entry in the
  component's table (`$on0`), which the context holds; `onclick={add}` uses
  `add`, and code written in place becomes a function the compiler names
  (`click0`). One listener on the document per event type looks the name up and
  calls `$on0.add($)(event, element)`.
- **What can't change is written once.** A binding that reads only literals,
  module constants and variables of the component that are never reassigned
  (`props`, here) goes in `$o0`, which `once(...)` writes and the instance
  doesn't keep. So does a binding in a list without a `key`, of what it reads
  only from the item, since an item there is its own key. The timer's label
  `for` and the title's `id` are written this way.
- **`update` and the hooks come from the runtime.** `update()` becomes
  `update($)()`. `onMount(fn)` and `onDestroy(fn)` become the `$mount` and
  `$destroy` entries of the table.
- **The rest of the file comes through as written,** types and all. Vite strips
  the types afterwards.

## Good to know

- **Destructure the Life** (`{ update, onDestroy }: Life`), and call `onMount`
  and `onDestroy` as statements of their own at the top of the component. The
  compiler turns them into entries of the component's table, which is the same
  for every instance.
- **A component's functions become arrow functions,** so they can't use `this`
  or `arguments`. Nor can a component use the name `$`, which is the context's.
- **A list item can't hold another list, a ref, or a handler that uses the
  item.** A handler is lifted out once for every item, so it has no item to use.
- **A closure that the component's code makes itself is still made for each
  instance.** `let stopAudio = () => { }` is one per timer, and so is each
  `onDelete` App passes to a timer, as in tsx-class.
- Otherwise, it's [tsx-action](../tsx-action#good-to-know): updates are
  explicit, `event.currentTarget` is the document, props are read once, a block
  holds one element or one component, and a `let` that changes needs widening
  (`let state = "stopped" as TimerState`).
- **An instance keeps about 1.1 KB of JavaScript per timer** (1,149 bytes),
  against 2.9 KB for tsx-action's closures and 1.2 KB for tsx-class's classes.
