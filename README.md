# Timer

A timer page which allows multiple timers to run at the same time.

[The website can be accessed here.](https://jon49.github.io/timer/)

## Implementations

The same app is written twenty-two times, once per directory in `src/`, to compare
ways of building a front end. They look and behave the same. `./tasks/e2e.sh`
runs one set of checks against every build to keep it that way: adding,
editing and validating timers (the time takes a click to edit, and a running
timer keeps going), the countdown, alarm and restart, the 2-minute
auto-stop, sounds, both options dialogs, delete, download/upload, the theme
toggle and arrow-key navigation. They all keep their data in the same `localStorage` key, so you can
switch between them without losing your timers.

| Implementation | HTML + JS, KB (raw / gzip / brotli) | Source lines | Startup, ms | Add 100 timers, ms | JS heap idle / running, MB | Heap per timer, JS / DOM, bytes | DOM elements | Script time while running, ms/s |
|---|---|---|---|---|---|---|---|---|
| van-timer | 13.9 / 5.8 / 5.1 | 597 | 98 | 58 | 0.85 / 1.70 | 5225 / 36528 | $\color{#2da44e}\mathbf{359}$ | 0.52 |
| react-timer | 230.3 / 72.2 / 62.3 | 535 | 169 | 355 | 1.48 / 2.74 | 9546 / 35943 | $\color{#2da44e}\mathbf{359}$ | 2.86 |
| react-imperative-timer | 193.6 / 61.6 / 53.0 | 558 | 163 | 360 | 1.42 / 2.67 | 8823 / 36359 | $\color{#2da44e}\mathbf{359}$ | 2.70 |
| svelte-timer | 68.3 / 26.1 / 23.4 | 526 | 122 | 124 | 1.26 / 2.18 | 11500 / 34525 | $\color{#2da44e}\mathbf{359}$ | 1.08 |
| solid-timer | 56.8 / 21.9 / 19.8 | 572 | 105 | 78 | 1.07 / 1.96 | 6958 / 34275 | $\color{#2da44e}\mathbf{359}$ | 0.82 |
| angular-timer | 171.6 / 57.5 / 51.7 | 554 | 164 | 146 | 2.32 / 3.35 | 16475 / 36802 | 362 | 1.87 |
| morph-timer | 25.2 / 9.2 / 8.1 | 570 | 98 | 2488 | 0.75 / 1.81 | 538 / 36540 | 361 | 0.40 |
| morph-scoped-timer | 25.7 / 9.3 / 8.3 | 586 | 113 | 86 | 0.76 / 1.77 | 547 / 36536 | 362 | 0.36 |
| html-tag-timer | 15.1 / 5.9 / 5.1 | 580 | 98 | 39 | $\color{#2da44e}\mathbf{0.67}$ / 1.60 | $\color{#2da44e}\mathbf{253}$ / 35033 | 361 | 0.44 |
| html-tag-async-timer | 16.7 / 6.5 / 5.6 | 601 | 94 | 48 | 0.69 / 1.63 | 279 / 35032 | 361 | 0.34 |
| malinajs | 18.0 / 7.4 / 6.5 | 512 | 99 | 69 | 0.86 / 1.71 | 4882 / 36078 | $\color{#2da44e}\mathbf{359}$ | $\color{#2da44e}\mathbf{0.19}$ |
| compiled-action | 15.0 / 5.7 / 4.9 | $\color{#2da44e}\mathbf{481}$ | 91 | 44 | 0.76 / 1.61 | 2836 / 35482 | 360 | 0.51 |
| tsx-action | 14.5 / 5.7 / 5.0 | 490 | 99 | 41 | 0.77 / 1.62 | 2927 / 33696 | 360 | 0.42 |
| tsx-class | 18.2 / 6.6 / 5.8 | 513 | 95 | 46 | 0.75 / 1.60 | 1206 / 33701 | 360 | 0.39 |
| tsx-signal | 20.2 / 7.3 / 6.4 | 508 | $\color{#2da44e}\mathbf{89}$ | 45 | 0.78 / 1.64 | 1859 / 33698 | 360 | 0.61 |
| tsx-context | 17.6 / 6.6 / 5.8 | 490 | 106 | 51 | 0.74 / 1.60 | 1155 / 33699 | 360 | 0.46 |
| tsx-context-dom-traversal | 18.5 / 6.9 / 6.1 | 490 | 93 | 37 | 0.73 / 1.58 | 961 / 33621 | 360 | 0.46 |
| _action | 13.9 / $\color{#2da44e}\mathbf{5.2}$ / $\color{#2da44e}\mathbf{4.5}$ | 608 | 99 | $\color{#2da44e}\mathbf{33}$ | 0.69 / $\color{#2da44e}\mathbf{1.53}$ | 409 / $\color{#2da44e}\mathbf{33062}$ | $\color{#2da44e}\mathbf{359}$ | 0.34 |
| data-action | 14.4 / 5.3 / 4.6 | 642 | 90 | 37 | 0.70 / 1.54 | 795 / 36169 | 379 | 0.47 |
| stage-left | 15.8 / 5.9 / 5.1 | 568 | 94 | 45 | 0.77 / 1.62 | 2005 / 36828 | 401 | 0.42 |
| vanilla | 14.1 / 5.3 / $\color{#2da44e}\mathbf{4.5}$ | 603 | 94 | 41 | 0.69 / 1.54 | 729 / 37372 | 400 | 0.38 |
| astro-timer | $\color{#2da44e}\mathbf{13.7}$ / 5.5 / 4.6 | 519 | 103 | 37 | 0.70 / 1.56 | 951 / 35497 | 452 | 0.36 |

Shared assets ([nimble.css](https://github.com/Leftium/nimble.css), `main.css`, images and sounds) live in `static/`. Each
implementation keeps its own copy of the few framework-neutral modules (the
store, alarm, ticker and download/upload), so each one stands alone.

## Comparison

Measured 2026-12-07 with Chromium 145 on an Intel Core i5-1235U laptop, with 20
saved timers. `./tasks/measure.sh` builds everything and prints this table.

| Implementation | HTML + JS, KB (raw / gzip / brotli) | Source lines | Startup, ms | Add 100 timers, ms | JS heap idle / running, MB | Heap per timer, JS / DOM, bytes | DOM elements | Script time while running, ms/s |
|---|---|---|---|---|---|---|---|---|
| van-timer | 13.9 / 5.8 / 5.1 | 597 | 98 | 58 | 0.85 / 1.70 | 5225 / 36528 | $\color{#2da44e}\mathbf{359}$ | 0.52 |
| react-timer | 230.3 / 72.2 / 62.3 | 535 | 169 | 355 | 1.48 / 2.74 | 9546 / 35943 | $\color{#2da44e}\mathbf{359}$ | 2.86 |
| react-imperative-timer | 193.6 / 61.6 / 53.0 | 558 | 163 | 360 | 1.42 / 2.67 | 8823 / 36359 | $\color{#2da44e}\mathbf{359}$ | 2.70 |
| svelte-timer | 68.3 / 26.1 / 23.4 | 526 | 122 | 124 | 1.26 / 2.18 | 11500 / 34525 | $\color{#2da44e}\mathbf{359}$ | 1.08 |
| solid-timer | 56.8 / 21.9 / 19.8 | 572 | 105 | 78 | 1.07 / 1.96 | 6958 / 34275 | $\color{#2da44e}\mathbf{359}$ | 0.82 |
| angular-timer | 171.6 / 57.5 / 51.7 | 554 | 164 | 146 | 2.32 / 3.35 | 16475 / 36802 | 362 | 1.87 |
| morph-timer | 25.2 / 9.2 / 8.1 | 570 | 98 | 2488 | 0.75 / 1.81 | 538 / 36540 | 361 | 0.40 |
| morph-scoped-timer | 25.7 / 9.3 / 8.3 | 586 | 113 | 86 | 0.76 / 1.77 | 547 / 36536 | 362 | 0.36 |
| html-tag-timer | 15.1 / 5.9 / 5.1 | 580 | 98 | 39 | $\color{#2da44e}\mathbf{0.67}$ / 1.60 | $\color{#2da44e}\mathbf{253}$ / 35033 | 361 | 0.44 |
| html-tag-async-timer | 16.7 / 6.5 / 5.6 | 601 | 94 | 48 | 0.69 / 1.63 | 279 / 35032 | 361 | 0.34 |
| malinajs | 18.0 / 7.4 / 6.5 | 512 | 99 | 69 | 0.86 / 1.71 | 4882 / 36078 | $\color{#2da44e}\mathbf{359}$ | $\color{#2da44e}\mathbf{0.19}$ |
| compiled-action | 15.0 / 5.7 / 4.9 | $\color{#2da44e}\mathbf{481}$ | 91 | 44 | 0.76 / 1.61 | 2836 / 35482 | 360 | 0.51 |
| tsx-action | 14.5 / 5.7 / 5.0 | 490 | 99 | 41 | 0.77 / 1.62 | 2927 / 33696 | 360 | 0.42 |
| tsx-class | 18.2 / 6.6 / 5.8 | 513 | 95 | 46 | 0.75 / 1.60 | 1206 / 33701 | 360 | 0.39 |
| tsx-signal | 20.2 / 7.3 / 6.4 | 508 | $\color{#2da44e}\mathbf{89}$ | 45 | 0.78 / 1.64 | 1859 / 33698 | 360 | 0.61 |
| tsx-context | 17.6 / 6.6 / 5.8 | 490 | 106 | 51 | 0.74 / 1.60 | 1155 / 33699 | 360 | 0.46 |
| tsx-context-dom-traversal | 18.5 / 6.9 / 6.1 | 490 | 93 | 37 | 0.73 / 1.58 | 961 / 33621 | 360 | 0.46 |
| _action | 13.9 / $\color{#2da44e}\mathbf{5.2}$ / $\color{#2da44e}\mathbf{4.5}$ | 608 | 99 | $\color{#2da44e}\mathbf{33}$ | 0.69 / $\color{#2da44e}\mathbf{1.53}$ | 409 / $\color{#2da44e}\mathbf{33062}$ | $\color{#2da44e}\mathbf{359}$ | 0.34 |
| data-action | 14.4 / 5.3 / 4.6 | 642 | 90 | 37 | 0.70 / 1.54 | 795 / 36169 | 379 | 0.47 |
| stage-left | 15.8 / 5.9 / 5.1 | 568 | 94 | 45 | 0.77 / 1.62 | 2005 / 36828 | 401 | 0.42 |
| vanilla | 14.1 / 5.3 / $\color{#2da44e}\mathbf{4.5}$ | 603 | 94 | 41 | 0.69 / 1.54 | 729 / 37372 | 400 | 0.38 |
| astro-timer | $\color{#2da44e}\mathbf{13.7}$ / 5.5 / 4.6 | 519 | 103 | 37 | 0.70 / 1.56 | 951 / 35497 | 452 | 0.36 |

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
  `src/lib/` (the `@jon49/web` actions in the morph and html-tag versions, and
  stage-left's template library).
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
  stopped, then with all 20 counting down.
- **Heap per timer**: the idle heap with 500 saved timers, less the idle heap
  with none, divided by 500. Median of 3 loads each. It shows what each timer
  keeps, which 20 timers are too few to see. JS is what the implementation's
  code keeps. DOM is what the browser keeps for each card's elements, text and
  attributes, which the JS heap columns don't count.
- **DOM elements**: elements on the page with 20 timers.
- **Script time while running**: JavaScript time per second of wall clock with
  20 timers counting down.

What stands out:

- **React costs the most to load.** Its page is 12–14× the size of the
  smallest (53–62 KB against 4.5 KB brotli), and it starts the slowest. Svelte and
  Solid come to 20–23 KB. VanJS, Malina.js, morph-timer and the hand-written
  ones stay at 4–8 KB.
- **Writing React the way its docs teach costs nothing at run time.**
  react-timer keeps the saved data in one reducer, uses controlled inputs, and
  counts down, rings and moves the focus in effects. react-imperative-timer
  goes around React for the same things. They come to about the same lines
  (535 against 558), add 100 timers in about the same time (347 ms against 341) and use
  the same heap. react-timer's extra 9 KB is React itself: `useEffectEvent` needs React
  19.2 or later, and 19.3 is that much bigger than the 19.0 the other one is on.
- **Angular loads about what React does, and zone.js is a quarter of it.** It's
  written the way Angular's docs teach now: signals, `model()` two-way bindings
  and effects. That's 554 lines, about React's. It runs with zone.js, which
  Angular 22 leaves out by default: zone.js patches the browser's async APIs, so
  Angular hears when each task (a click, a timeout) ends and renders then.
  Without it, Angular rendered a change on the next animation frame or timer
  task, so each new card waited for a frame, and adding 100 timers took 2
  seconds, 1.7 of them the 100 frames. With it, that takes 127 ms, about
  Svelte's (118), against React's 341–347. The rest costs more. It loads 51.7 KB
  brotli, 12 more than without zone.js and about React-imperative's 53.0, and
  starts in 162 ms, against 144 without it, Solid's 108 and React's 156–169. It
  keeps the most per timer, 16.5 KB of JS, against 11.9 without zone.js and
  Svelte's 11.5, most likely the task object zone.js keeps for each listener it
  wraps. And since each tick of the shared ticker is a task, each one ends in
  change detection over the whole app: 1.85 ms of script a second with 20
  running, against 0.94 without it, the most after React.
- **Startup is mostly the browser's own work.** Everything but Svelte,
  Angular and React draws its 20 timers in 90–108 ms. About half of that is the
  frame's style, layout and paint, which every page pays alike, so the
  scripts differ by only a few milliseconds. Svelte takes 123 ms, Angular 162
  and React 156–169.
- **The dependency-free versions are the smallest and lightest**, but not by
  much. VanJS and Malina.js are within 1–2 KB of them, with about the same heap.
- **Re-rendering everything has a cost, and scoping the render removes it.**
  morph-timer starts about as fast as any of them, but each new timer re-renders
  and morphs every timer, so the time to add one grows with the number there
  already are. Adding 100 takes 2.3 seconds, the slowest of all and about 7×
  React (341–347 ms); adding 20 took 120 ms. morph-scoped-timer renders only the
  new card, and adds 100 about 30× faster (78 ms). It costs 16 lines of code and
  0.1 KB. Both change the same DOM
  nodes, because idiomorph leaves unchanged nodes alone. The time goes to
  rendering the HTML and diffing it.
- **Once the render is scoped, the morph isn't needed.** html-tag-timer has
  the same actions as morph-scoped-timer. It sets `outerHTML`/`innerHTML` on
  the part that changed, and gives the focus back to the element with the same
  `id`. A start, stop or ring changes only the clock button, so that's all it
  replaces. Without idiomorph or the streaming templates, it's 5.2 KB brotli
  against 8.1, about the size of the hand-written ones, and it adds 100 timers
  about as fast as they do (43 ms against 36–45). It stays on html-template-tag 4.0.1: from 4.1 on, the
  tag checks the HTML so far against 444 attribute names for every value it
  fills in. That costs about 1 ms per card with the CPU slowed 4×, and tripled
  the time to add 20 timers (34 ms).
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
  That's 1.2 KB per timer, 60% less, against Malina's 4.9 and _action's 0.4.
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
  `$.state`. That's 1,133 bytes per timer, against tsx-class's 1,184 and
  tsx-action's 2,927, with none of tsx-class's `this.`: 490 lines, the same as
  tsx-action. A timer keeps one context object in place of a class instance,
  and a `Bound` as tsx-class's does, less the label `for` and title `id`: the
  compiler can see that nothing reassigns the `id` they read, so it writes them
  once and doesn't keep them. A call passes the context on (`later($)`), so
  nothing is made when a handler runs or a binding updates; only a function
  passed on as a value becomes a closure, there. It's 5.6 KB brotli, like
  tsx-class, and adds 100 timers as fast as tsx-action and tsx-class (40 ms
  against 43 and 39).
  The compiler is the cost: it asks TypeScript's checker what each name refers
  to, and comes to about 950 lines against tsx-action's 440. And a component's
  functions can't use `arguments`, which would have the context first.
- **Compiling the markup to code is as fast as writing it by hand, and
  bigger.** tsx-context-dom-traversal is tsx-context with one change to its
  compiler: where tsx-context writes a component's markup through a spec that
  the runtime's `Bound` walks, it compiles each component's own markup to a
  function of its own. Each value is compared with the last one, kept on the
  context beside its node, and written straight to it
  (`$.$e1.hidden = !!$v`). The text and blocks' anchors are in the template,
  found by traversing it (`firstChild.nextSibling`, not `childNodes[1]`, which
  Blink keeps a NodeList for: 280 bytes of DOM per timer), not swapped in.
  It adds 100 timers in 38 ms against _action's 33 (tsx-context takes 40),
  and keeps 939 bytes per timer against tsx-context's 1,133 and _action's 409.
  Its startup and script time while running are _action's, within what
  changes from one run to the next (94 ms against 93, 0.23 ms a second against
  0.39). But the code it writes for each component makes it 5.9 KB brotli
  against tsx-context's 5.6 and _action's 4.5, and its compiler comes to about
  1,100 lines.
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
  control makes 951 bytes of JS per timer, against vanilla's 729; the dialogs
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
  id map and a string of its own.
- **Signals cost some memory back.** tsx-signal is tsx-class with its state
  in signals: each binding follows the signals it reads and runs again by
  itself when one changes, so nothing calls `update()`. That saves 5 lines (508
  against 513), and costs 0.6 KB of runtime and 1.9 KB per timer against 1.2,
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
  The JS each timer keeps varies sixtyfold. html-tag-timer keeps the least,
  253 bytes, not much more than its saved data: it has no object per timer, and
  it builds cards from HTML strings and finds elements by `id` when it needs
  them, so it never holds one. The morph versions keep about 540 bytes, the
  hand-written ones 0.7–2 KB, VanJS and Malina about 5, React 9–10, Svelte
  11.5, and Angular the most, 16.5. But each card's elements cost the browser 34–37 KB in every
  implementation, 2 to 100 times what the JS differs by. Counting both, a timer
  takes 34–38 KB in the template and hand-written versions, 40–41 KB in VanJS,
  Solid and Malina, 44–45 KB in React and Svelte, and 53 KB in Angular. The JSX versions keep
  33.7 KB: JSX drops the whitespace between tags, which leaves 9 text nodes
  in a card instead of 26. _action keeps the least (33.1 KB), since it drops
  that whitespace too and has no `<span>` for the time.
- **Dialogs that wait in the page add up.** _action and data-action used to keep
  each timer's settings dialog (12 sound choices) and the all-timers dialog in
  the page, 1,048 elements in all. Now, like the others, they create a dialog
  when it opens, and their card and dialog `<template>`s are made in their
  script rather than kept in the page. That brought them to 379, and adding
  timers got about a third faster; _action, with no `<span>` for the time, is
  now at 359. astro-timer keeps its dialogs in the page, as Astro would
  render them, and has 452. VanJS kept two empty `<div>`s for each place
  a dialog goes (419); it now has 359, like most of the others. What's left
  comes from the approach: data-action, vanilla and stage-left put each card's
  time in a `<span>` of its own, and the custom-element ones also wrap each
  card in an `<x-timer>` or `<timer-card>`. None keeps an `<audio>` element: they all play the
  alarm with `new Audio()`.
- **A running timer costs next to nothing anywhere.** Every implementation shares
  one ticker and updates only the time's text, so 20 running timers take about
  3 ms or less of script time a second. The cheapest write the new time into the time's
  existing text node. VanJS replaces that node every second, and
  React, Svelte and Solid do more bookkeeping per update. This column is noisy:
  the same build can measure up to twice as much on one run as on another.
