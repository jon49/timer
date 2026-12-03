# tsx-action

The timer written as typed `.tsx` function components, compiled into the code
[_action](../_action) has by hand: a `<template>` per component, `x` attributes
that `getXElements` collects, and `_click="name"` actions dispatched to the
component. It compiles to the same code as
[compiled-action](../compiled-action), from markup TypeScript checks.

The compiler is in [`compiler/`](compiler):
- [`compile.js`](compiler/compile.js) (about 440 lines) reads each file with
  TypeScript's parser.
- [`vite-plugin.js`](compiler/vite-plugin.js) runs it before Vite's own TSX
  transform.
- [`runtime.ts`](compiler/runtime.ts) (about 270) is the code the compiled
  components call.
- [`jsx.d.ts`](compiler/jsx.d.ts) holds the types the markup is checked against.

```sh
npm start                       # Vite dev server
npm run check                   # typecheck everything, markup included
npm run build                   # to ../../dist/tsx-action
npm run show src/Timer.tsx      # print what a file's components compile to
```

## What you write

A component is a function at the top of a file whose last statement returns
JSX. It takes its props, and its `Life`:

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

| Write | Means |
|---|---|
| `{expr}` | Text. |
| `name={expr}` | An attribute, or the property for `value`, `checked`, `hidden`, `disabled`, `selected`, `open`, `required` and `multiple`. `false`, `null` and `undefined` remove an attribute. Attributes keep their HTML names: `class`, `for`, `aria-label`. |
| `onclick={add}` | A DOM event (lowercase), calling `add(event, element)`, where `element` is the one with the handler. |
| `onclick={() => open = true}` | The same, with the function written in place. |
| `ref={addButton}` | Puts the element in `let addButton!: HTMLButtonElement`. |
| `{cond && <X/>}`, `{cond ? <X/> : <Y/>}` | Shows one side or the other. A side can also be `null`. |
| `{list.map(item => <li key={item.id}>…</li>)}` | One per item. Without `key`, an item is its own key. |
| `<Options prop={expr} onClose={() => ...} />` | A child component. A prop named `onSomething` updates this component after it runs. |
| `update()` | From `Life`: writes what changed into the DOM. |
| `onMount(fn)`, `onDestroy(fn)` | From `Life`: run `fn` once the component is in the page, and when it's removed. |

## What it compiles to

```ts
import type { Life } from "../compiler/runtime.ts"
import Options from "./Options.tsx"

import { after, anchor, clone, each, life, on, template, text, updater, when } from "../compiler/runtime.ts"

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

export default function Counter(props: { title: string }, $life = life()) {
    let { update }: Life = $life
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

    let [$root, $x] = clone($t0)
    addButton = $x.addButton
    let $update = $life.$update = updater(
        [text($x.t0), "text", () => props.title],
        [text($x.t1), "text", () => count],
        [$x.addButton, "disabled", () => count >= 10],
        each(anchor($x.b0), () => items, (item) => item.id, (item) => {
            let [$root, $x] = clone($t1)
            let update = updater(
                [$root, "text", () => item.name],
            )
            update()
            return { root: $root, update, set: ($item) => { (item = $item) } }
        }),
        when(anchor($x.b1), () => open, () => Options({ onClose: after(() => open = false, $life) })),
    )
    $root.app = Object.assign($life, { add, click0: () => open = true })
    $update()
    return $root
}
```

- **Only the returned JSX changes.** The compiler replaces the `return <…>`
  with the code that makes the element, and hands the component its `Life` as
  `$life`. The rest of the file, and every expression in the markup, comes
  through as written, types and all. Vite strips the types afterwards.
- **The markup becomes a `<template>`.** JSX drops whitespace that holds a line
  break, so the template has none. The `\` that ends each line in the template
  literal adds nothing to the string; it only keeps the lines readable.
- **Only the elements the code changes get an `x`.** An element is named after
  its ref, else its `name` attribute, else a number (`e0`). Where a block goes
  there's a placeholder `<template x="b0">`, which becomes a comment. A `{value}`
  that shares its element with other content gets `<template x="t0">`, which
  becomes a text node.
- **Handlers become `_click="name"` attributes.** A function keeps its own name.
  Code gets a generated one (`click0`). They go on the root's `app`, which is
  the component's `Life`. `on("click")` adds one listener on the document per
  event type, in the capture phase, so events that don't bubble (a dialog's
  `close`) work too.
- **What the markup shows becomes one `updater(...)` list** of `[element, what,
  value]`. Each entry remembers what it last wrote and writes only when the
  value changes.

## Types

[`jsx.d.ts`](compiler/jsx.d.ts) takes each tag's properties from the DOM's own
`HTMLElementTagNameMap` and its events from `HTMLElementEventMap`. So these all
fail `npm run check`:

- `<button titel="x">`: "Did you mean 'title'?"
- `<input value={3}>`
- a `ref` to an `HTMLInputElement` on a `<button>`
- a missing or mistyped prop on a component
- `element.valueAsNumber` in a button's handler

TypeScript reports one attribute error per element at a time.

## Good to know

- **Updates are explicit.** After a handler that the markup runs, its component
  updates, and after an `onSomething` prop runs, the component that passed it
  does. Anything else (a timeout, a tick, a promise) calls `update()`.
- **`event.currentTarget` is the document,** which listens for every element.
  Use the handler's second argument, `element`, instead. Its type is right.
- **TypeScript narrows a `let` in the markup to its first value.** With
  `let state: TimerState = "stopped"`, `state === "running"` in the markup is
  an error, because TypeScript can't see that the markup reads it after
  `start()` changes it. Widen it: `let state = "stopped" as TimerState`.
- **Handlers and props are read once,** when the component is made. To change
  what a child shows, recreate it (put it in a condition, or give its list item
  a new key).
- **JSX goes only in what a component returns.** JSX anywhere else is an error,
  since nothing would compile it. So are `{...spread}` attributes and content
  inside a child component.
- **A block holds one element or one component,** and so does a component,
  unless it's only ever mounted: `mount(document.body, App)` lets App return a
  `<>fragment</>`.
- **Nothing calls `preventDefault()` for you.** Give a button in a form
  `type="button"`, or call `event.preventDefault()`.
- **Each instance gets its own copy of every function in the component** and
  of every binding's getter, about 2.9 KB per timer. [tsx-class](../tsx-class)
  makes them once per class instead.
