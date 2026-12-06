# tsx-class

The timer written as typed `.tsx` class components, compiled into the code
[_action](../_action) has by hand: a `<template>` per component, `x` attributes
that `getXElements` collects, and `_click="name"` actions that call the
component's methods. It's [tsx-action](../tsx-action) with classes in place of
functions, so that an instance carries no closures. Its state is fields, its
handlers are methods, and everything else is made once per class.

The compiler is in [`compiler/`](compiler):
- [`compile.js`](compiler/compile.js) (about 450 lines) reads each file with
  TypeScript's parser.
- [`vite-plugin.js`](compiler/vite-plugin.js) runs it before Vite's own TSX
  transform.
- [`runtime.ts`](compiler/runtime.ts) (about 400) holds `Component` and the
  code the compiled components call.
- [`jsx.d.ts`](compiler/jsx.d.ts) holds the types the markup is checked against.

```sh
npm start                       # Vite dev server
npm run check                   # typecheck everything, markup included
npm run build                   # to ../../dist/tsx-class
npm run show src/Timer.tsx      # print what a file's components compile to
```

## What you write

A component extends `Component<Props>`, and its `render()` returns JSX:

```tsx
import { Component } from "../compiler/runtime.ts"
import Options from "./Options.tsx"

export default class Counter extends Component<{ title: string }> {
    count = 0
    open = false
    items: { id: number, name: string }[] = []
    addButton!: HTMLButtonElement

    add() {
        this.count++
        this.items = [...this.items, { id: this.count, name: `Item ${this.count}` }]
        this.later()
    }

    // Not run from the markup, so it updates the component itself.
    later() {
        setTimeout(() => {
            this.count = 0
            this.update()
            this.addButton.focus()
        }, 5000)
    }

    render() {
        return <section>
            <h2>{this.props.title}: {this.count}</h2>
            <button ref={this.addButton} onclick={this.add} disabled={this.count >= 10}>Add</button>
            <button onclick={() => this.open = true}>Options</button>
            <ul>
                {this.items.map(item => <li key={item.id}>{item.name}</li>)}
            </ul>
            {this.open && <Options onClose={() => this.open = false} />}
        </section>
    }
}
```

| Write | Means |
|---|---|
| `{expr}` | Text. |
| `name={expr}` | An attribute, or the property for `value`, `checked`, `hidden`, `disabled`, `selected`, `open`, `required` and `multiple`. `false`, `null` and `undefined` remove an attribute. Attributes keep their HTML names: `class`, `for`, `aria-label`. |
| `onclick={this.add}` | A DOM event (lowercase), calling `this.add(event, element)`, where `element` is the one with the handler. |
| `onclick={() => this.open = true}` | The same, with the code written in place. The compiler makes it a method. |
| `ref={this.addButton}` | Puts the element in the field `addButton!: HTMLButtonElement`. |
| `{cond && <X/>}`, `{cond ? <X/> : <Y/>}` | Shows one side or the other. A side can also be `null`. |
| `{list.map(item => <li key={item.id}>…</li>)}` | One per item. Without `key`, an item is its own key. |
| `<Options prop={expr} onClose={() => ...} />` | A child component. A prop named `onSomething` updates this component after it runs. |
| `<Dialog title="Options">…</Dialog>` | A child component with content: markup that's still this component's, with its bindings and handlers, shown where Dialog's `render()` puts `{this.props.children}`. Dialog declares `children?: JSX.Children` in its props. |
| `render() { return <Dialog>…</Dialog> }` | A component that wraps another: its root is Dialog's, and its `update()` updates the content it gave it. |
| `this.props` | The props, read once when the component is made. |
| `this.update()` | Writes what changed into the DOM. |
| `onMount()`, `onDestroy()` | Methods that run once the component is in the page, and when it's removed. |

## What it compiles to

```ts
import { Component } from "../compiler/runtime.ts"
import Options from "./Options.tsx"

import { Bound, after, clone, each, on, template, when } from "../compiler/runtime.ts"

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
    ["", "text", function (item) { return item.name }],
]
let $b1 = [
    ["t0", "data", function () { return this.props.title }],
    ["t1", "data", function () { return this.count }],
    ["addButton", "disabled", function () { return this.count >= 10 }],
    ["b0", each(function () { return this.items }, function (item) { return item.id }, { t: $t1, b: $b0 })],
    ["b1", when(function () { return this.open }, function () { return new Options({ onClose: after(() => this.open = false, this) }).render() })],
]

export default class Counter extends Component<{ title: string }> {
    count = 0
    open = false
    items: { id: number, name: string }[] = []
    addButton!: HTMLButtonElement

    add() {
        this.count++
        this.items = [...this.items, { id: this.count, name: `Item ${this.count}` }]
        this.later()
    }

    // Not run from the markup, so it updates the component itself.
    later() {
        setTimeout(() => {
            this.count = 0
            this.update()
            this.addButton.focus()
        }, 5000)
    }

    click0() {
        this.open = true
    }

    render() {
        let [$root, $x] = clone($t0)
        this.addButton = $x.addButton
        this.$bound = new Bound(this, $root, $x, $b1)
        $root.app = this
        this.update()
        return $root
    }
}
```

- **Everything that's the same for every instance is made once,** when the
  module loads:
  - **The template.** JSX drops whitespace that holds a line break. The `\` that
    ends each line adds nothing to the string; it only keeps the lines readable.
  - **The handlers, as methods on the class.** `onclick={this.add}` dispatches
    to `add` on the prototype. Code written in place becomes a method the
    compiler adds (`click0`).
  - **A spec of the bindings** (`$b0`, `$b1`): `[x name, what, getter]`. Each
    getter is a `function` that the instance calls with itself as `this`, and
    in a list, with the item and its index. Blocks and child components are
    entries too.
- **`render()` becomes the code that makes one instance's element.** It clones
  the template, puts the refs in their fields, and makes a `Bound`: the
  instance's elements and the values it last wrote to them. That and your
  fields are all an instance holds.
- **Handlers become `_click="name"` attributes** on one listener on the
  document per event type (`on("click")`), in the capture phase, so events
  that don't bubble (a dialog's `close`) work too. The root's `app` is the
  component itself.
- **Content between a component's tags is made by the component that wrote
  it** (`new Content(this, $t0, $b1)`, passed as the `children` prop): a
  template and spec of its own, which the child moves in at its `slot` entry.
  The content's bindings are called with the writer as `this`, and update when
  the writer does. Its elements with handlers carry an `owner` entry: the
  writer, set as the element's `owner`, which the listener calls in place of the
  nearest `[data-root]`.
- **The rest of the file comes through as written,** types and all. Vite strips
  the types afterwards.

## Types

[`jsx.d.ts`](compiler/jsx.d.ts) takes each tag's properties from the DOM's own
`HTMLElementTagNameMap` and its events from `HTMLElementEventMap`. A
component's props are its `props` field's type. So a misspelled attribute, a
wrongly typed value, a `ref` to the wrong kind of element, or a missing prop
all fail `npm run check`. TypeScript reports one attribute error per element at
a time. Fields aren't narrowed to their first value the way a `let` is, so
`state: TimerState = "stopped"` needs no widening, unlike in tsx-action.

## Good to know

- **Updates are explicit.** After a handler that the markup runs, its component
  updates, and after an `onSomething` prop runs, the component that passed it
  does. Anything else (a timeout, a tick, a promise) calls `this.update()`.
- **`render()` may only return JSX.** Its getters are made once, outside it, so
  they can't see a variable declared in it. Put what it needs in a field or a
  method.
- **A list item can't hold another list, a ref, or a handler that uses the
  item.** A handler is a method, made once for every item, so it has no item to
  use. One that doesn't use the item is fine, and so is a handler on the list's
  parent that finds the item from `event.target`.
- **Generated method names** (`click0`, `change0`) go on your class. Don't name
  your own methods that way.
- **`event.currentTarget` is the document,** which listens for every element.
  Use the handler's second argument, `element`, instead.
- **Props are read once,** when the component is made. To change what a child
  shows, recreate it (put it in a condition, or give its list item a new key).
- **JSX goes only in what `render()` returns.** JSX anywhere else is an error,
  since nothing would compile it. So are `{...spread}` attributes.
- **`{this.props.children}` goes in once, outside any block,** since the
  content is made once and moves in where it goes. The content can't hold a
  ref, and like a block, it reads its writer's fields, not the child's.
- **A block holds one element or one component,** and so does `render()`,
  unless the component is only ever mounted: `mount(document.body, App)` lets
  App return a `<>fragment</>`.
- **Nothing calls `preventDefault()` for you.** Give a button in a form
  `type="button"`, or call `event.preventDefault()`.
- **An instance keeps about 1.2 KB of JavaScript per timer,** against 2.9 KB for
  tsx-action's closures and 0.8 KB for _action's hand-written classes. What's
  left over _action is the `Bound` and the list's bookkeeping, and the two
  closures App makes for each timer's `onDelete`.
