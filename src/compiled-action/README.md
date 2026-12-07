# compiled-action

The timer written as [Malina.js](https://malinajs.github.io/)-like `.xht`
components, compiled into the code [_action](../_action) has by hand: a
`<template>` per component, `x` attributes that `getXElements` collects, and
`_click="name"` actions dispatched to the component. The compiler is in
[`compiler/`](compiler): [`compile.js`](compiler/compile.js) (about 460 lines),
a Vite plugin, and [`runtime.ts`](compiler/runtime.ts) (about 240), the code the
compiled components call.

```sh
npm start                       # Vite dev server
npm run check                   # typecheck the runtime, main.ts and shared/
npm run build                   # to ../../dist/compiled-action
npm run show src/Timer.xht      # print what a component compiles to
```

## What you write

A component is a `<script>` and its markup:

```html
<script>
    import Options from "./Options.xht"

    export let title

    let count = 0
    let open = false
    let items = []

    function add() {
        count++
        items = [...items, { id: count, name: `Item ${count}` }]
        later()
    }

    // Not run from the markup, so it updates the component itself.
    function later() {
        setTimeout(() => {
            count = 0
            $update()
            addButton.focus()
        }, 5000)
    }
</script>

<section>
    <h2>{title}: {count}</h2>
    <button #addButton @click={add} disabled={count >= 10}>Add</button>
    <button @click={open = true}>Options</button>
    <ul>
        {#each items as item (item.id)}
            <li>{item.name}</li>
        {/each}
    </ul>
    {#if open}
        <Options @close={open = false} />
    {/if}
</section>
```

| Write | Means |
|---|---|
| `export let title` | A prop, read once when the component is made. `export let x = 1` gives it a default. |
| `{expr}` | Text. |
| `name={expr}`, `{name}` | An attribute, or the property for `value`, `checked`, `hidden`, `disabled`, `selected`, `open`, `required` and `multiple`. `false`, `null` and `undefined` remove an attribute. |
| `@click={add}` | A DOM event, any name, calling `add($event)`. |
| `@click={open = true}` | Code to run on the event, with `$event` in scope. |
| `#addButton` | Puts the element in the variable `addButton`, which the compiler declares. |
| `{#if expr}…{:else}…{/if}` | Shows one side or the other. |
| `{#each list as item, i (key)}…{/each}` | One per item. Without `(key)`, an item is its own key. |
| `<Options prop={expr} @close={...} />` | A child component. `@close` runs when it calls `$emit("close", detail)`, with `detail` as `$event`. |
| `$update()` | Writes what changed into the DOM. |
| `$onMount(fn)`, `$onDestroy(fn)` | Run `fn` once the component is in the page, and when it's removed. |

## What it compiles to

```js
import { anchor, clone, each, on, template, text, updater, when } from "../compiler/runtime.ts"
import Options from "./Options.xht"

on("click")

let $t0 = template(`<section data-root><h2><template x="t0"></template>: <template x="t1"></template></h2><button x="addButton" _click="add">Add</button><button _click="click0">Options</button><ul><template x="b0"></template></ul><template x="b1"></template></section>`)
let $t1 = template(`<li></li>`)

export default function Counter($props = {}) {
    let [$root, $x] = clone($t0)
    let addButton = $x.addButton
    let title = $props.title
    let count = 0
    let open = false
    let items = []

    function add() {
        count++
        items = [...items, { id: count, name: `Item ${count}` }]
        later()
    }

    // Not run from the markup, so it updates the component itself.
    function later() {
        setTimeout(() => {
            count = 0
            $update()
            addButton.focus()
        }, 5000)
    }

    let $update = updater(
        [text($x.t0), "text", () => title],
        [text($x.t1), "text", () => count],
        [addButton, "disabled", () => count >= 10],
        each(anchor($x.b0), () => items, (item) => item.id, (item) => {
            let [$root, $x] = clone($t1)
            let update = updater(
                [$root, "text", () => item.name],
            )
            update()
            return { root: $root, update, set: ($item) => { (item = $item) } }
        }),
        when(anchor($x.b1), () => open, () => Options({ $on: { close: () => { open = false; $update() } } })),
    )
    $root.app = { add, click0: () => { open = true }, $update }
    $update()
    return $root
}
```

- **The markup becomes a `<template>`,** written as you wrote it but for the
  whitespace between tags that breaks the line, which the browser would keep
  as text nodes (20 in each timer card), and cloned for each instance. Text
  keeps its own spaces, so a space that matters goes on the same line as what
  it separates, as `_action`'s `page.ts` does.
- **Only the elements the code changes get an `x`.** An element is named after
  its ref, else its `name` attribute, else a number (`e0`). Where a block goes
  there's a placeholder `<template x="b0">`, which becomes a comment. A `{value}`
  that shares its element with other content gets `<template x="t0">`, which
  becomes a text node.
- **Handlers become `_click="name"` attributes.** A function keeps its own name.
  Code gets a generated one (`click0`). They all go on the root's `app`.
  `on("click")` adds one listener on the document per event type, in the
  capture phase, so events that don't bubble (a dialog's `close`) work too. The
  listener finds the nearest `[data-root]` whose `app` has the handler.
- **What the markup shows becomes one `updater(...)` list** of `[element, what,
  value]`. Each entry remembers what it last wrote and writes only when the
  value changes. A text node's text is rewritten in place.
- **Your script comes through as written,** inside the component function, with
  its imports moved to the top of the module.

## Good to know

- **Updates are explicit.** After a handler that the markup runs, its component
  updates, and after a child's `@event`, the parent does. Anything else (a
  timeout, a tick, a promise) calls `$update()`. Malina rewrites your
  assignments to do this itself; this compiler leaves your code alone instead.
  `$update()` checks all of a component's bindings, but it only writes the
  ones that changed.
- **A block holds one element or one component,** and so does a component,
  unless it's only ever mounted: `mount(document.body, App)` lets App have
  several top-level elements.
- **Props are read once,** when the component is made, like a constructor's
  arguments. To change what a child shows, recreate it (put it in an `{#if}` or
  give its `{#each}` item a new key).
- **A keyed item gets its new value** when the key stays the same but the item
  changes. An unkeyed item never changes, since it is its own key.
- **Nothing calls `preventDefault()` for you.** Give a button in a form
  `type="button"`, or call `$event.preventDefault()`.
- **The script is plain JavaScript.** It isn't typechecked. For TypeScript, see
  [tsx-action](../tsx-action).
- **Malina features that aren't here:** reactive `$:` statements, slots, event
  modifiers (`@click|prevent`), event forwarding (`@@close`), and `{* ... }`.
- **Each instance gets its own copy of every function in the component** and
  of every binding's getter, about 2.8 KB per timer. [tsx-class](../tsx-class)
  makes them once per class instead.
