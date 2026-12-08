# html-tag-compiled

The timer written as [html-tag-timer](../html-tag-timer)'s views, from the same
source, with each `html` template compiled away at build time. A view still
builds its card as an HTML string, and an action still swaps in only what it
changed, but the string is built by a plain template literal: no tag function
runs in the browser, and `html-template-tag` isn't in the bundle. TypeScript's
checker says which values need escaping, so a number or a fixed string goes in
as it is.

The compiler is in [`compiler/`](compiler):
- [`compile.js`](compiler/compile.js) (about 310 lines) reads each module with
  TypeScript's parser, asks its checker what each value is, and is also the
  Vite plugin that runs it before Vite strips the types.
- [`runtime.ts`](compiler/runtime.ts) (about 20) holds `esc` and `value`, what
  the compiled templates call, and the `html` tag they're written with, which
  throws if it's ever called.
- [`print.js`](compiler/print.js) prints what a file compiles to.

```sh
npm start                       # Vite dev server
npm run check                   # typecheck
npm run build                   # to ../../dist/html-tag-compiled
npm run show src/views.ts       # print what a file's templates compile to
```

## What you write

What html-tag-timer writes: `html` templates, where `${x}` is escaped, `$${x}`
goes in as it is, and an array is joined. A view returns a string, so a nested
view goes in with `$${}`.

```ts
import { html } from "../compiler/runtime.ts"

type Item = { id: number, name: string, done: boolean }

const when = (b: unknown, s: string) => b ? s : ""

export function listView(title: string, items: Item[], tags?: string[] | string) {
    return html`
<section>
    <h2>${title} (${items.length})</h2>
    <ul>
        ${items.map(item => html`
        <li id="item-${item.id}" $${when(item.done, `class="done"`)}>
            ${item.name}
            $${buttonView(item.done ? "Undo" : "Done")}
        </li>`)}
    </ul>
    <p>${tags}</p>
    $${html`<small>${"Saved & synced"}</small>`}
</section>`
}

function buttonView(label: "Undo" | "Done") {
    return html`<button _click="toggle">${label}</button>`
}
```

## What it compiles to

```ts
import { esc as $esc, value as $value } from "../compiler/runtime.ts"
import { html } from "../compiler/runtime.ts"

type Item = { id: number, name: string, done: boolean }

const when = (b: unknown, s: string) => b ? s : ""

export function listView(title: string, items: Item[], tags?: string[] | string) {
    return `<section><h2>${$esc(title)} (${items.length})</h2><ul>${items.map(item => `<li id="item-${item.id}" ${(item.done ? `class="done"` : "")}>${$esc(item.name)}${buttonView(item.done ? "Undo" : "Done")}</li>`).join("")}</ul><p>${$value(tags)}</p><small>Saved &amp; synced</small></section>`
}

function buttonView(label: "Undo" | "Done") {
    return `<button _click="toggle">${label}</button>`
}
```

- **Each template becomes a template literal** that builds the same string the
  tag would have. The tag reads the template's raw text, so `\n` in one stays
  a backslash and an `n`, as it did.
- **The whitespace between tags goes,** as html-tag-timer's `compact-html.js`
  takes it out, the way JSX does: a run with a line break between two tags, or
  between a tag and a `${}`, goes away; one next to text becomes a space; one
  without a line break stays. So a space that has to show beside a `${}` has
  to be on the same line.
- **What each value is decides what's done with it.** The checker says:
  - a number, boolean or `null` (`${items.length}`, `${item.id}`), or a string
    literal type with nothing to escape (`${label}`), goes in as it is;
  - an array (`${items.map(...)}`) gets `.join("")`, unescaped, as the tag
    joined it;
  - a string or an object gets `$esc(...)` (`${title}`, `${item.name}`);
  - anything that may or may not be an array (`any`, `unknown`, or a union
    with an array in it, like `tags`) gets `$value(...)`, which checks when it
    runs, as the tag does.

  `$${}` goes in as it is either way, but for an array, which is joined.
- **A string literal is escaped now** and becomes part of the text:
  `${"Saved & synced"}` is `Saved &amp; synced`.
- **A nested view becomes part of its parent.** `` $${html`<small>...`} `` is
  written into the outer template, not built as a string of its own.
  `$${buttonView(...)}` stays a call.
- **A small helper is written out in place.** A call to one of the module's
  own `const f = (a, b) => expr` is `expr`, with each parameter replaced by its
  argument: `$${when(item.done, ...)}` is `${(item.done ? ... : "")}`. It's done
  only where that can't change what runs: `expr` may name only its
  parameters, each at most once, and only one argument may do anything (a
  literal or a name does nothing), which `expr` has to run before anything
  else (`b`, first in `b ? s : ""`), since an argument runs before the call
  but `expr` may not run it at all. Otherwise the call stays.
- **The rest of the file comes through as written,** types and all, and the
  `html` import, no longer used, is dropped from the bundle with `when`.

## Good to know

- **The tag is found by its name,** `html`. A template given to anything else
  is left as it is, and so is `html` called as a function, which throws.
- **The checker sees the whole project,** from `tsconfig.json`, so it knows
  what the other modules return (`formatTime` is a string, `run.end` a
  number). The Vite plugin builds a program once and makes it again, reusing
  what hasn't changed, for each module it compiles.
- **It doesn't know `<pre>`, `<textarea>`, `<script>`, `<style>` or
  comments,** whose whitespace it takes out like any other.
- **`page.ts`'s markup is an `html` template too,** so the header and footer
  have no whitespace text nodes.
- Otherwise, it's [html-tag-timer](../html-tag-timer): one `_click`/`_change`/
  `_load` listener per event from `@jon49/web`'s actions, a card's only id is
  `timer-${id}`, and `render.ts` swaps in only the clock button, the time, the
  allowed sounds or the dialog, giving the focus back to the element in the
  same place.
- **It's 0.2 KB brotli smaller than html-tag-timer,** and adds 100 timers in
  30–33 ms against its 37. Building a card's string takes about 3 µs on a
  fresh page against the tag's 13, and 0.8 µs against 2.8 once the code is
  warm. Its memory is the same: about 240 bytes of JavaScript per timer.
