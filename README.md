# Timer

A timer page which allows multiple timers to run at the same time.

[The website can be accessed here.](https://jon49.github.io/timer/)

## Implementations

The same app is written eighteen times, once per directory in `src/`, to compare
ways of building a front end. They look and behave the same. `./tasks/e2e.sh`
runs one set of checks against every build to keep it that way: adding,
editing and validating timers (the time takes a click to edit, and a running
timer keeps going), the countdown, alarm and restart, the 2-minute
auto-stop, sounds, both options dialogs, delete, download/upload, the theme
toggle and arrow-key navigation. They all keep their data in the same `localStorage` key, so you can
switch between them without losing your timers.

| Implementation | Path | How it's built |
|---|---|---|
| [van-timer](src/van-timer) | `/van/` | [VanJS](https://vanjs.org/) states and `van.tags`. |
| [react-timer](src/react-timer) | `/react/` | [React 19](https://react.dev/) written the way React's docs teach: one reducer for the saved data, handed down through props and a context, controlled inputs, and effects for the countdown, the alarm and the focus. |
| [svelte-timer](src/svelte-timer) | `/svelte/` | [Svelte 5](https://svelte.dev/) with runes. |
| [solid-timer](src/solid-timer) | `/solid/` | [SolidJS 2.0](https://www.solidjs.com/) signals and split effects. |
| [angular-timer](src/angular-timer) | `/angular/` | [Angular 22](https://angular.dev/) standalone components with signals, `model()` two-way bindings and effects, with zone.js, built with the Angular CLI. |
| [html-tag-timer](src/html-tag-timer) | `/html-tag/` | `_click`/`_change`/`_load` actions from [@jon49/web](https://github.com/jon49/jon49-web), with no morphing. Each renders only what it changed (one timer's clock or time, or the dialog) with [html-template-tag](https://github.com/AntonioVdlC/html-template-tag) and swaps it in with `outerHTML`/`innerHTML`. |
| [html-tag-async-timer](src/html-tag-async-timer) | `/html-tag-async/` | html-tag-timer with [html-template-tag-stream](https://github.com/jon49/html-template-tag-async)'s async generator templates in place of strings, so each render is awaited and renders queue one after another. |
| [html-tag-compiled](src/html-tag-compiled) | `/html-tag-compiled/` | html-tag-timer with its `html` templates [compiled](src/html-tag-compiled/compiler) at build time into plain template literals: no tag runs in the browser, values TypeScript knows need no escaping go in as they are, and small helpers such as `when(...)` are written out in place. |
| [malinajs](src/malinajs) | `/malinajs/` | [Malina.js](https://malinajs.github.io/) components, compiled with Rollup. |
| [compiled-action](src/compiled-action) | `/compiled-action/` | Malina-like `.xht` components, compiled by [its own small compiler](src/compiled-action/compiler) into what _action is written as by hand: a `<template>`, `x` elements and `_click` actions, plus one list of bindings per component that writes only what changed. |
| [tsx-action](src/tsx-action) | `/tsx-action/` | The same compiled code, written as typed `.tsx` components: TypeScript checks the markup against the DOM's own element types, and [the compiler](src/tsx-action/compiler) reads it with TypeScript's parser. |
| [tsx-class](src/tsx-class) | `/tsx-class/` | The same, with class components: state in fields, handlers as methods, and every binding [compiled](src/tsx-class/compiler) to a function made once per class, so an instance carries no closures. |
| [tsx-signal](src/tsx-signal) | `/tsx-signal/` | The same classes with their state in signals: each binding [follows](src/tsx-signal/compiler) the signals it reads and runs again on its own when one changes, so nothing calls `update()`. |
| [tsx-context](src/tsx-context) | `/tsx-context/` | tsx-action's own source, [compiled](src/tsx-context/compiler) so that an instance holds no closures: each of a component's functions is lifted to module level as a function that takes the instance's context first, and its variables become fields of that one context object. |
| [tsx-context-dom-traversal](src/tsx-context-dom-traversal) | `/tsx-context-dom-traversal/` | tsx-context, with each component's own markup [compiled](src/tsx-context-dom-traversal/compiler) to an update function that writes straight to nodes it finds by traversing the template, not through a spec. |
| [_action](src/_action) | `/` and `/_action/` | `<template>` clones and a small `_click="method"` attribute dispatcher. The main site. |
| [vanilla](src/vanilla) | `/vanilla/` | Custom elements and DOM APIs only. |
| [astro-timer](src/astro-timer) | `/astro/` | [Astro](https://astro.build/) the way its docs teach it, with no UI framework: `.astro` components rendered at build time, each with its own `<script>`, and custom elements that copy each card from a `<template>`. |

Shared assets ([nimble.css](https://github.com/Leftium/nimble.css), `main.css`, images and sounds) live in `static/`. Each
implementation keeps its own copy of the few framework-neutral modules (the
store, alarm, ticker and download/upload), so each one stands alone.

## Comparison

Measured 2026-12-08 with Chromium 145 on an Intel Core i5-1235U laptop, with 20
saved timers. `./tasks/measure.sh` builds everything and prints this table.

| Implementation | HTML + JS, KB (raw / gzip / brotli) | Source lines | Startup, ms | Add 100 timers, ms | JS heap idle / running, MB | Heap per timer, JS / DOM, bytes | DOM elements | Script time while running, ms/s |
|---|---|---|---|---|---|---|---|---|
| van-timer | 13.9 / 5.8 / 5.1 | 597 | 98 | 56 | 0.87 / 1.72 | 5224 / 36525 | $\color{#2da44e}\mathbf{359}$ | 0.45 |
| react-timer | 230.3 / 72.2 / 62.2 | 535 | 163 | 353 | 1.49 / 2.76 | 9515 / 35944 | $\color{#2da44e}\mathbf{359}$ | 3.00 |
| svelte-timer | 68.3 / 26.1 / 23.5 | 525 | 123 | 116 | 1.25 / 2.18 | 11507 / 34524 | $\color{#2da44e}\mathbf{359}$ | 1.34 |
| solid-timer | 56.8 / 21.9 / 19.8 | 571 | 106 | 87 | 1.07 / 1.96 | 6956 / 34273 | $\color{#2da44e}\mathbf{359}$ | 0.70 |
| angular-timer | 171.6 / 57.5 / 51.7 | 553 | 168 | 125 | 2.32 / 3.36 | 16475 / 36804 | 362 | 1.71 |
| html-tag-timer | 15.1 / 6.0 / 5.2 | 592 | $\color{#2da44e}\mathbf{93}$ | 39 | $\color{#2da44e}\mathbf{0.66}$ / 1.61 | 251 / $\color{#2da44e}\mathbf{33047}$ | 361 | 0.30 |
| html-tag-async-timer | 16.8 / 6.6 / 5.7 | 613 | 94 | 45 | 0.68 / 1.64 | 274 / 33053 | 361 | 0.33 |
| html-tag-compiled | 14.7 / 5.9 / 5.0 | 591 | $\color{#2da44e}\mathbf{93}$ | 32 | $\color{#2da44e}\mathbf{0.66}$ / 1.61 | $\color{#2da44e}\mathbf{242}$ / 33057 | 360 | 0.33 |
| malinajs | 18.0 / 7.4 / 6.5 | 512 | 97 | 66 | 0.86 / 1.71 | 4888 / 36074 | $\color{#2da44e}\mathbf{359}$ | $\color{#2da44e}\mathbf{0.17}$ |
| compiled-action | 14.4 / 5.6 / 4.9 | $\color{#2da44e}\mathbf{479}$ | 96 | 40 | 0.76 / 1.61 | 2834 / 33167 | 360 | 0.45 |
| tsx-action | 14.5 / 5.7 / 5.0 | 490 | 95 | 39 | 0.77 / 1.62 | 2925 / 33249 | 360 | 0.53 |
| tsx-class | 18.5 / 6.8 / 5.9 | 513 | 106 | 44 | 0.76 / 1.62 | 1020 / 33250 | 360 | 0.58 |
| tsx-signal | 20.7 / 7.5 / 6.6 | 508 | 99 | 42 | 0.80 / 1.65 | 1736 / 33247 | 360 | 0.62 |
| tsx-context | 17.5 / 6.8 / 6.0 | 490 | 95 | 36 | 0.76 / 1.61 | 977 / 33169 | 360 | 0.52 |
| tsx-context-dom-traversal | 18.6 / 7.0 / 6.1 | 490 | 97 | 33 | 0.73 / 1.58 | 790 / 33174 | 360 | 0.43 |
| _action | 13.8 / $\color{#2da44e}\mathbf{5.2}$ / $\color{#2da44e}\mathbf{4.5}$ | 600 | $\color{#2da44e}\mathbf{93}$ | $\color{#2da44e}\mathbf{27}$ | 0.68 / $\color{#2da44e}\mathbf{1.54}$ | 297 / 33056 | $\color{#2da44e}\mathbf{359}$ | 0.33 |
| vanilla | 14.1 / 5.3 / $\color{#2da44e}\mathbf{4.5}$ | 602 | 95 | 39 | 0.70 / $\color{#2da44e}\mathbf{1.54}$ | 732 / 36587 | 400 | 0.36 |
| astro-timer | $\color{#2da44e}\mathbf{13.7}$ / 5.5 / 4.6 | 518 | 102 | 35 | 0.70 / 1.56 | 937 / 35493 | 452 | 0.31 |

Lower is better in every column, and the best in each is in bold green.

What each column measures:

- **HTML + JS**: the page and every script and stylesheet it loads, less what
  all of them share (nimble, `main.css`, images, sounds). Compressed with gzip -9
  and brotli 11.
- **Source lines**: lines of the app's own code and `index.html`, not counting
  blank lines or lines that are only a comment. About 200 of them are the
  shared modules every implementation copies. Library code isn't counted,
  wherever it lives: not the frameworks in `node_modules`, the compilers next
  to `src/`, or the copies of libraries some implementations keep in
  `src/lib/` (the `@jon49/web` actions in the html-tag versions).
- **Startup**: from navigation until the browser has drawn all 20 timers (the
  end of the frame's style, layout and paint), with the CPU slowed 4× to stand
  in for a phone. Median of 7 runs. Every page but astro-timer's starts from
  the same empty `<body>` and draws its header and footer from its script, so
  each one does the same work before its first frame. astro-timer's HTML has
  all but the cards. Runs vary by about ±10 ms, so smaller
  differences are noise.
- **Add 100 timers**: clicking Add Timer 100 times on an empty page, waiting for
  each new timer to appear. CPU slowed 4×, median of 3 runs.
- **JS heap**: used heap after garbage collection, first with all timers
  stopped, then with all 20 counting down. The page first allocates enough
  garbage to set off minor GCs: a full GC on its own keeps the JS wrapper of
  every node the page's script has touched, which a minor GC drops when
  nothing holds it, so without them the number turned on whether the page
  happened to have allocated enough by then.
- **Heap per timer**: the idle heap with 500 saved timers, less the idle heap
  with none, divided by 500. Median of 3 loads each. It shows what each timer
  keeps, which 20 timers are too few to see. JS is what the implementation's
  code keeps. DOM is what the browser keeps for each card's elements, text and
  attributes, which the JS heap columns don't count.
- **DOM elements**: elements on the page with 20 timers.
- **Script time while running**: JavaScript time per second of wall clock with
  20 timers counting down.

What stands out:

- **React costs the most to load.** Its page is 14× the size of the
  smallest (62 KB against 4.5 KB brotli), and it starts the slowest. Svelte and
  Solid come to 20–23 KB. VanJS, Malina.js and the hand-written ones stay at
  4–7 KB.
- **Angular loads about what React does, and zone.js is a quarter of it.** It's
  written the way Angular's docs teach now: signals, `model()` two-way bindings
  and effects. That's 554 lines, about React's. It runs with zone.js, which
  Angular 22 leaves out by default: zone.js patches the browser's async APIs, so
  Angular hears when each task (a click, a timeout) ends and renders then.
  Without it, Angular rendered a change on the next animation frame or timer
  task, so each new card waited for a frame, and adding 100 timers took 2
  seconds, 1.7 of them the 100 frames. With it, that takes 127 ms, about
  Svelte's (118), against React's 355. The rest costs more. It loads 51.7 KB
  brotli, 12 more than without zone.js and against React's 62.3, and
  starts in 162 ms, against 144 without it, Solid's 108 and React's 169. It
  keeps the most per timer, 16.5 KB of JS, against 11.9 without zone.js and
  Svelte's 11.5, most likely the task object zone.js keeps for each listener it
  wraps. And since each tick of the shared ticker is a task, each one ends in
  change detection over the whole app: 1.85 ms of script a second with 20
  running, against 0.94 without it, the most after React.
- **Startup is mostly the browser's own work.** Everything but Svelte,
  Angular and React draws its 20 timers in 93–106 ms. About half of that is the
  frame's style, layout and paint, which every page pays alike, so the
  scripts differ by only a few milliseconds. Svelte takes 123 ms, React 163
  and Angular 168.
- **The dependency-free versions are the smallest and lightest**, but not by
  much. VanJS and Malina.js are within 1–2 KB of them, with about the same heap.
- **Rendering only what changed needs no morph.** html-tag-timer builds its
  views as HTML strings, and an action replaces only the part that changed,
  giving the focus back to the element in the same place in the new markup.
  A start, stop or ring changes only the clock button, so that's all it
  replaces. It's 5.2 KB brotli, about the size of the hand-written ones, and
  it adds 100 timers about as fast as they do (39 ms against 27–39). It used
  to give every control it re-renders an `id`, so the focus could find it
  again, and every element an action reads a `data-id`, about 15 attributes
  a card. Now a card has one id, an action finds its timer from the card it's
  in, and the time's inputs share one `_change` on their fieldset. That took
  it from 35.0 to 33.1 KB of DOM per timer, as little as _action's. The
  versions it came from re-rendered a whole timer, or the whole app, and
  morphed it in with idiomorph: that took 86 ms and 2.5 seconds, since
  re-rendering everything made each new timer cost more than the last. It
  stays on html-template-tag 4.0.1: from 4.1 on, the tag checks the HTML so
  far against 444 attribute names for every value it fills in. That costs
  about 1 ms per card with the CPU slowed 4×, and tripled the time to add 20
  timers (34 ms).
- **Compiling the tag away saves a little.** html-tag-compiled is
  html-tag-timer with each `html` template compiled at build time into a plain
  template literal (`npm run show src/views.ts` prints it): TypeScript's
  checker says which values need escaping (a number or a fixed string
  doesn't), arrays get `.join("")`, a nested view becomes part of its parent,
  and `when(...)` is written out in place. It's 0.2 KB brotli smaller, with
  no tag in the bundle, and adds 100 timers in 30–33 ms against
  html-tag-timer's 37, in three runs of each. Once the code is warm, building
  a card's string goes from about 2.8 µs to 0.8 µs, about 1% of adding a
  timer, most of which is saving to `localStorage` and parsing the HTML. But
  adding 100 timers to a fresh page runs it mostly before the engine has
  optimized it, where the tag's generic loop is much slower than a template
  literal: the first 100 cards take about 13 µs each with the tag and 3 µs
  compiled, which with the CPU slowed 4× is most of the gap.
- **A compiler can write the hand-written version.** compiled-action's
  components read like Malina.js's (`{value}`, `@click={...}`, `{#if}`,
  `{#each}`), and they're the shortest of all, at 481 lines against Malina's 512.
  What they compile to is what _action has by hand: each component is a
  `<template>`, the elements it changes carry an `x`, and its handlers are
  `_click="name"` attributes on one listener. `npm run show src/Timer.xht`
  prints it. It comes to 4.9 KB brotli, against Malina's 6.5 and _action's 4.5,
  and adds 100 timers in 46 ms, against _action's 33. Its runtime, about
  190 lines next to the compiler, isn't counted, just as Malina's isn't. Each
  second, a running timer checks all 13 of its bindings and writes the one that
  changed, the time.
- **Types cost nothing at run time.** tsx-action compiles to the same code as
  compiled-action, from `.tsx` components that TypeScript checks: a misspelled
  attribute, a prop of the wrong type, or a `ref` on the wrong kind of element
  fails `tsc`. It's 490 lines against 481, and the same size and speed (5.0 KB
  brotli, 43 ms to add 100 timers against 46). In place of `{#if}` and `{#each}`, it
  compiles `{open && <X/>}` and `{list.map(x => <X/>)}`.
- **Closures made for each instance cost memory.** compiled-action and tsx-action make
  each component a function, so every timer gets its own copy of every function
  in it, and of every binding's getter: 2.8–2.9 KB per timer. tsx-class makes
  each component a class. Its handlers are methods, and each binding compiles
  to one function per class that every instance calls with itself as `this`.
  That's 1.0 KB per timer, 65% less, against Malina's 4.9 and _action's 0.3.
  What's left over _action is the bookkeeping for the bindings and the list,
  and the two closures App makes for each timer's `onDelete`. It costs `this.`
  everywhere, as _action does, 23 more lines, and 0.6 KB. And `render()` may
  only return JSX, since the functions it compiles to are made once and can't
  see its variables.
- **A compiler can take the closures out instead.** tsx-context compiles
  tsx-action's own source, unchanged. It lifts each of a component's functions
  to module level as a plain function, made once, that takes the instance's
  context first, and makes each variable those functions or the markup read a
  field of that one object: `toggle()` becomes `toggle($)`, and `state` becomes
  `$.state`. That's 974 bytes per timer, against tsx-class's 1,020 and
  tsx-action's 2,925, with none of tsx-class's `this.`: 490 lines, the same as
  tsx-action. A timer keeps one context object in place of a class instance,
  and a `Bound` as tsx-class's does, less the label `for` and title `id`: the
  compiler can see that nothing reassigns the `id` they read, so it writes them
  once and doesn't keep them. Its `Bound` keeps the timer's root and the
  last values, not the nodes: the compiler names each node by its path from
  the root (`[1, 2]`: the second child, then its third node), which the update
  follows when a value changes, since holding a node costs its JS wrapper as
  well as the reference. That, with its arrays copied to their length (a
  pushed-to array keeps room for about 16), took it from 1,153 bytes to 968,
  and tsx-class, which got the same, from 1,205 to 1,021. A call passes the context on (`later($)`), so
  nothing is made when a handler runs or a binding updates; only a function
  passed on as a value becomes a closure, there. It's 6.0 KB brotli, against
  tsx-class's 5.9, and adds 100 timers in 35 ms, against 40 for both
  tsx-action and tsx-class. It took 42 until its list stopped rebuilding a
  `Map` of every timer on each change: the timers whose key is where it was
  update in place, so adding one to the end touches only the new one. A
  card's nodes are all found by their paths, its refs included, so its
  template has no `x` and a new card isn't searched for them. And its text and
  blocks' anchors are in the template, not swapped in: the time's text is one
  node, whose binding writes it whole (`" " + formatClock(...)`). That took a
  text node off each card (33,170 bytes of DOM per timer, against 33,251).
  The JS column showed it as a rise, from 980 to 1,017, until the measurement
  set off minor GCs first: a full GC on its own kept the wrappers of nodes a
  new card's values were written into.
  The compiler is the cost: it asks TypeScript's checker what each name refers
  to, and comes to about 950 lines against tsx-action's 440. And a component's
  functions can't use `arguments`, which would have the context first.
- **Compiling the markup to code is nearly as fast as writing it by hand,
  and bigger.** tsx-context-dom-traversal is tsx-context with one change to its
  compiler: where tsx-context writes a component's markup through a spec that
  the runtime's `Bound` walks, it compiles each component's own markup to a
  function of its own. Each value is compared with the last one, kept on the
  context, and written straight to its node, which the update finds by its
  path from the component's root (`$.$r.firstChild.nextSibling.hidden =
  !!$v`). The context keeps the root, not each node: holding a node costs its
  JS wrapper as well as the reference, and keeping seven of them cost 135
  bytes per timer, as keeping five cost _action 86. The text and blocks'
  anchors are in the template, found by traversing it (`firstChild.nextSibling`,
  not `childNodes[1]`, which Blink keeps a NodeList for: 280 bytes of DOM per
  timer), not swapped in. It adds 100 timers in 31–38 ms over the
  last three runs, against _action's 26–31 (tsx-context took 35 in the last),
  and keeps 790 bytes per timer against tsx-context's 974 and _action's 297. Its startup and script time while running are
  _action's, within what changes from one run to the next. But the code it
  writes for each component makes it 6.2 KB brotli against tsx-context's 6.0
  and _action's 4.5, and its compiler comes to about 1,100 lines.
- **Astro's way costs what the docs' patterns cost.** astro-timer is
  written as Astro's docs teach, with no UI framework: `.astro` components
  that Astro renders to HTML at build time, each with its own `<script>`.
  It's the one page whose `<body>` isn't empty: the header, footer and both
  dialogs are in its HTML, and only the cards, saved in the browser, are drawn
  by script, from a `<template>` that a `<timer-list>` copies. Each card is a
  `<timer-card>` custom element that sets itself up in `connectedCallback`,
  with a listener per control, and the components talk through document
  events. It's the shortest of the hand-written ones (519 lines) and adds 100
  timers in 37 ms, about as fast as they do, but the docs' patterns cost: a listener closure per
  control makes 937 bytes of JS per timer, against vanilla's 732; the dialogs
  waiting in the page make 452 elements; and Astro writes each component's
  script as a module of its own, 7 files in all, which start in 103 ms
  against 90–99 for the others like it. Astro itself adds nothing in the
  browser: everything it runs, it runs at build time.
- **What a first, less Astro-like astro-timer taught _action.** It kept the
  page in `<template>`s in the `<head>`, and was the lightest of all: no
  whitespace text nodes in its cards (Astro's `compressHTML` drops them), the
  time written into the text after the pencil rather than a `<span>`, and only
  the elements it changes kept as fields. _action now goes further: its
  templates drop the whitespace between lines, its time has no `<span>`, the
  time entry's focus goes through `_focusin`/`_focusout` actions rather than
  two closures per card, and a timer keeps none of its elements but the card,
  in place of a proxy over all of them. It finds the rest in the card by
  their classes when it changes them (`querySelector(card, ".clock")`, a
  function so the minifier can shorten it). That takes it from 798 to 409
  bytes of JS per timer, from 36.2 to 33.1 KB of DOM, the least of all, and
  from 379 elements to 359, and saves 33 lines. Holding the five elements as
  fields kept 495 bytes of JS and 33.4 KB of DOM; giving them ids
  (`clock1`) to find with `getElementById` kept 413 bytes of JS but cost
  33.9 KB of DOM, since each id is an attribute, an entry in the document's
  id map and a string of its own. And a card gets its `Timer` only when one
  of its actions first runs (`data-root="timer"` names what the dispatcher
  makes), so a card no one has touched keeps no object, as html-tag-timer's
  don't. That took it to 297 bytes of JS per timer, from 401 measured the
  same way.
- **Signals cost some memory back.** tsx-signal is tsx-class with its state
  in signals: each binding follows the signals it reads and runs again by
  itself when one changes, so nothing calls `update()`. That saves 5 lines (508
  against 513), and costs 0.7 KB of runtime and 1.7 KB per timer against 1.0,
  still less than tsx-action's closures (2.9). Each binding that reads a signal
  (11 of a timer's 13) is an effect object of its own, each signal is one, and
  the two hold each other. An effect that read one signal holds it in a field,
  and a signal read by one effect holds that one, with an array only once there
  are more: the first version put every link in an array and kept 3.2 KB per
  timer. Each second, a running timer runs only its time's binding, where
  tsx-class checks all 13, but the script time doesn't show it. tsx-signal
  has measured higher in the last three runs (0.59 ms a second against 0.33,
  0.64 against 0.48, 0.66 against 0.51), but 0.54 against 0.53 in the one
  before, and this column can measure twice as much from one run to the next. Startup and adding timers are the same.
- **The DOM is most of a timer's memory, and it's about the same everywhere.**
  The JS each timer keeps varies sixtyfold. The html-tag versions keep the
  least, 242–274 bytes, not much more than their saved data: they have no object per timer,
  and they build cards from HTML strings and find elements in their card when
  they need them, so they never hold one. The hand-written ones keep 0.3–1 KB, VanJS and Malina about 5, React 9–10, Svelte
  11.5, and Angular the most, 16.5. But each card's elements cost the browser 34–37 KB in every
  implementation, 2 to 100 times what the JS differs by. Counting both, a timer
  takes 34–38 KB in the template and hand-written versions, 40–41 KB in VanJS,
  Solid and Malina, 44–45 KB in React and Svelte, and 53 KB in Angular. The JSX versions keep
  33.2 KB: JSX drops the whitespace between tags, which leaves 9 text nodes
  in a card instead of 26. _action and the html-tag versions keep the least
  (33.1 KB), since they drop that whitespace too and have no attributes a card
  doesn't need; _action has no `<span>` for the time either. What an element's
  attributes take is shared by every copy of a template until one of them is
  changed, removed or even written with the value it has: the compiled
  versions used to remove the `x` they find their elements by, which cost
  each card about 450 bytes of DOM, and leave it now.
- **Dialogs that wait in the page add up.** _action used to keep each
  timer's settings dialog (12 sound choices) and the all-timers dialog in the
  page, 1,048 elements in all. Now, like the others, it creates a dialog when
  it opens, and its card and dialog `<template>`s are made in its script
  rather than kept in the page. That brought it to 379, and adding timers got
  about a third faster; with no `<span>` for the time, it's now at 359. astro-timer keeps its dialogs in the page, as Astro would
  render them, and has 452. VanJS kept two empty `<div>`s for each place
  a dialog goes (419); it now has 359, like most of the others. What's left
  comes from the approach: vanilla puts each card's time in a `<span>` of its
  own, and the custom-element ones also wrap each card in an `<x-timer>` or
  `<timer-card>`. None keeps an `<audio>` element: they all play the
  alarm with `new Audio()`.
- **A running timer costs next to nothing anywhere.** Every implementation shares
  one ticker and updates only the time's text, so 20 running timers take about
  3 ms or less of script time a second. The cheapest write the new time into the time's
  existing text node. VanJS replaces that node every second, and
  React, Svelte and Solid do more bookkeeping per update. This column is noisy:
  the same build can measure up to twice as much on one run as on another.
