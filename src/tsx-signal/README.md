# tsx-signal

The timer written as typed `.tsx` class components whose state is signals,
compiled into the code [_action](../_action) has by hand: a `<template>` per
component, `x` attributes that `getXElements` collects, and `_click="name"`
actions that call the component's methods. It's [tsx-class](../tsx-class) with
signals in place of `this.update()`. Each binding follows the signals it reads,
and when one changes, only that binding runs again. Nothing has to be told to
update, whether the change comes from a click, a tick or a timeout.

The compiler is in [`compiler/`](compiler):
- [`compile.js`](compiler/compile.js) (about 440 lines) reads each file with
  TypeScript's parser. It's tsx-class's, less the code that updated after
  handlers and callback props.
- [`vite-plugin.js`](compiler/vite-plugin.js) runs it before Vite's own TSX
  transform.
- [`runtime.ts`](compiler/runtime.ts) (about 550) holds `Component`, the
  signals, and the code the compiled components call.
- [`jsx.d.ts`](compiler/jsx.d.ts) holds the types the markup is checked against.

```sh
npm start                       # Vite dev server
npm run check                   # typecheck everything, markup included
npm run build                   # to ../../dist/tsx-signal
npm run show src/Timer.tsx      # print what a file's components compile to
```

## What you write

A component extends `Component<Props>`. What its markup shows is held in
signals, and its `render()` returns JSX:

```tsx
import { Component, signal } from "../compiler/runtime.ts"
import Options from "./Options.tsx"

export default class Counter extends Component<{ title: string }> {
    count = signal(0)
    open = signal(false)
    items = signal<{ id: number, name: string }[]>([])
    addButton!: HTMLButtonElement

    add() {
        let n = ++this.count.value
        this.items.value = [...this.items.value, { id: n, name: `Item ${n}` }]
        this.later()
    }

    // Written from a timeout: what shows the count follows it all the same.
    later() {
        setTimeout(() => {
            this.count.value = 0
            this.addButton.focus()
        }, 5000)
    }

    render() {
        return <section>
            <h2>{this.props.title}: {this.count.value}</h2>
            <button ref={this.addButton} onclick={this.add} disabled={this.count.value >= 10}>Add</button>
            <button onclick={() => this.open.value = true}>Options</button>
            <ul>
                {this.items.value.map(item => <li key={item.id}>{item.name}</li>)}
            </ul>
            {this.open.value && <Options onClose={() => this.open.value = false} />}
        </section>
    }
}
```

| Write | Means |
|---|---|
| `count = signal(0)` | State the markup follows. Read and write it as `this.count.value`; `this.count.peek()` reads it without following it. |
| `{expr}` | Text. |
| `name={expr}` | An attribute, or the property for `value`, `checked`, `hidden`, `disabled`, `selected`, `open`, `required` and `multiple`. `false`, `null` and `undefined` remove an attribute. Attributes keep their HTML names: `class`, `for`, `aria-label`. |
| `onclick={this.add}` | A DOM event (lowercase), calling `this.add(event, element)`, where `element` is the one with the handler. |
| `onclick={() => this.open.value = true}` | The same, with the code written in place. The compiler makes it a method. |
| `ref={this.addButton}` | Puts the element in the field `addButton!: HTMLButtonElement`. |
| `{cond && <X/>}`, `{cond ? <X/> : <Y/>}` | Shows one side or the other. A side can also be `null`. |
| `{list.map(item => <li key={item.id}>…</li>)}` | One per item. Without `key`, an item is its own key. |
| `<Options prop={expr} onClose={() => ...} />` | A child component. |
| `<Dialog title="Options">…</Dialog>` | A child component with content: markup that's still this component's, with its bindings and handlers, shown where Dialog's `render()` puts `{this.props.children}`. Dialog declares `children?: JSX.Children` in its props. |
| `render() { return <Dialog>…</Dialog> }` | A component that wraps another: its root is Dialog's. |
| `this.props` | The props, read once when the component is made. |
| `batch(() => ...)` | Writes several signals, then runs each binding they changed once. |
| `onMount()`, `onDestroy()` | Methods that run once the component is in the page, and when it's removed. |

## What it compiles to

```ts
import { Component, signal } from "../compiler/runtime.ts"
import Options from "./Options.tsx"

import { bind, clone, each, on, template, when } from "../compiler/runtime.ts"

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
    ["t1", "data", function () { return this.count.value }],
    ["addButton", "disabled", function () { return this.count.value >= 10 }],
    ["b0", each(function () { return this.items.value }, function (item) { return item.id }, { t: $t1, b: $b0 })],
    ["b1", when(function () { return this.open.value }, function () { return new Options({ onClose: () => this.open.value = false }) })],
]

export default class Counter extends Component<{ title: string }> {
    count = signal(0)
    open = signal(false)
    items = signal<{ id: number, name: string }[]>([])
    addButton!: HTMLButtonElement

    add() {
        let n = ++this.count.value
        this.items.value = [...this.items.value, { id: n, name: `Item ${n}` }]
        this.later()
    }

    // Written from a timeout: what shows the count follows it all the same.
    later() {
        setTimeout(() => {
            this.count.value = 0
            this.addButton.focus()
        }, 5000)
    }

    click0() {
        this.open.value = true
    }

    render() {
        let [$root, $x] = clone($t0)
        this.addButton = $x.addButton
        bind(this, $root, $x, $b1)
        $root.app = this
        return $root
    }
}
```

The template, the handlers and the spec are tsx-class's, made once when the
module loads. What differs is what `bind(...)` makes of the spec, in place of
tsx-class's `new Bound(...)`:

- **Each binding is an effect.** It calls its getter with the component as
  `this`, notes each signal the getter reads (through a method, too:
  `this.showEntry()` reads `editing` and `timer`), and writes its element. When
  one of those signals is written, the binding runs again, and writes its
  element only if its value changed. A running timer's tick writes
  `timeLeft`, and only the time's text runs again, none of the timer's other
  bindings.
- **A binding that reads no signal is dropped** after its first write, since
  nothing can change it: `for={`timerTitle${this.props.id}`}` costs nothing
  after it's drawn. In a list item, every binding is kept, since it runs again
  when its key comes back with another item.
- **The signals hold the bindings, not the component.** `render()` keeps
  nothing of them. A signal keeps the effects that read it, and each block
  keeps the effects made for what it shows, so that removing it (a closed
  dialog, a deleted timer) disposes them. A binding inside a dialog that read a
  signal of the timer would otherwise stay subscribed to it.
- **What links them is kept small.** An effect that read one signal holds it in
  a field, and a signal read by one effect holds that one; each takes an array
  only once there are more. A binding outside a list keeps no item or index.
  That brought a timer from 3.2 KB to 1.9.
- **A write runs its bindings right away,** so the code after it sees the page
  up to date: `editTime()` sets `editing`, and the inputs show in time for the
  next line to focus one. A write inside a binding or a `batch()` waits until it
  ends, and then each binding it changed runs once, however many of its signals
  were written.
- **Handlers and hooks don't follow what they read.** A blur that a binding's
  write causes runs its handler with no effect listening, so the binding doesn't
  start following what the handler reads.

## Good to know

- **Show what changes through a signal.** A plain field shows the value it has
  when the component is drawn; writing it later changes nothing on the page.
  Fields the markup doesn't show (`timeout`, `stopAudio`, refs) stay plain.
- **A signal is compared with `===`.** Mutating an array or object it holds
  changes nothing: write a new one (`this.items.value = [...this.items.value, x]`).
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
  shows, pass it a signal, or recreate it (put it in a condition, or give its
  list item a new key).
- **JSX goes only in what `render()` returns.** JSX anywhere else is an error,
  since nothing would compile it. So are `{...spread}` attributes.
- **`{this.props.children}` goes in once, outside any block,** since the
  content is made once and moves in where it goes. The content can't hold a
  ref, and like a block, it reads its writer's signals, not the child's.
- **A block holds one element or one component,** and so does `render()`,
  unless the component is only ever mounted: `mount(document.body, App)` lets
  App return a `<>fragment</>`.
- **Nothing calls `preventDefault()` for you.** Give a button in a form
  `type="button"`, or call `event.preventDefault()`.
