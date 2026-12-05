# Timer

A timer page which allows multiple timers to run at the same time.

[The website can be accessed here.](https://jon49.github.io/timer/)

## Implementations

The same app is written nineteen times, once per directory in `src/`, to compare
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
| [react-imperative-timer](src/react-imperative-timer) | `/react-imperative/` | React 19 function components that reach past React: a shared mutable store, inputs that save on the native `change` event, and a module-level key listener that finds the cards with DOM queries. |
| [svelte-timer](src/svelte-timer) | `/svelte/` | [Svelte 5](https://svelte.dev/) with runes. |
| [solid-timer](src/solid-timer) | `/solid/` | [SolidJS 2.0](https://www.solidjs.com/) signals and split effects. |
| [angular-timer](src/angular-timer) | `/angular/` | [Angular 22](https://angular.dev/) standalone components with signals, `model()` two-way bindings and effects, zoneless, built with the Angular CLI. |
| [morph-timer](src/morph-timer) | `/morph/` | Every change renders the whole app with [html-template-tag-stream](https://github.com/jon49/html-template-tag-async) and [idiomorph](https://github.com/bigskysoftware/idiomorph) morphs it in. `_click`/`_change`/`_load` actions come from [@jon49/web](https://github.com/jon49/jon49-web). |
| [morph-scoped-timer](src/morph-scoped-timer) | `/morph-scoped/` | The same, except each action renders and morphs only what it changed: one timer's card, or the open dialog. |
| [html-tag-timer](src/html-tag-timer) | `/` and `/html-tag/` | The same actions as morph-scoped-timer, with no morphing. Each renders only what it changed (one timer's clock or time, or the dialog) with [html-template-tag](https://github.com/AntonioVdlC/html-template-tag) and swaps it in with `outerHTML`/`innerHTML`. The main site. |
| [malinajs](src/malinajs) | `/malinajs/` | [Malina.js](https://malinajs.github.io/) components, compiled with Rollup. |
| [compiled-action](src/compiled-action) | `/compiled-action/` | Malina-like `.xht` components, compiled by [its own small compiler](src/compiled-action/compiler) into what _action is written as by hand: a `<template>`, `x` elements and `_click` actions, plus one list of bindings per component that writes only what changed. |
| [tsx-action](src/tsx-action) | `/tsx-action/` | The same compiled code, written as typed `.tsx` components: TypeScript checks the markup against the DOM's own element types, and [the compiler](src/tsx-action/compiler) reads it with TypeScript's parser. |
| [tsx-class](src/tsx-class) | `/tsx-class/` | The same, with class components: state in fields, handlers as methods, and every binding [compiled](src/tsx-class/compiler) to a function made once per class, so an instance carries no closures. |
| [tsx-signal](src/tsx-signal) | `/tsx-signal/` | The same classes with their state in signals: each binding [follows](src/tsx-signal/compiler) the signals it reads and runs again on its own when one changes, so nothing calls `update()`. |
| [tsx-closure](src/tsx-closure) | `/tsx-closure/` | tsx-action's own source, [compiled](src/tsx-closure/compiler) so that an instance holds no closures: each of a component's functions is lifted to module level as `(context) => (...args) => ...`, and its variables become fields of one context object. |
| [_action](src/_action) | `/_action/` | `<template>` clones and a small `_click="method"` attribute dispatcher. |
| [data-action](src/data-action) | `/data-action/` | The same, with `data-action="method"` attributes. |
| [stage-left](src/stage-left) | `/stage-left/` | Custom elements rendered with the `stage-left` template library in the directory. |
| [vanilla](src/vanilla) | `/vanilla/` | Custom elements and DOM APIs only. |

Shared assets ([nimble.css](https://github.com/Leftium/nimble.css), `main.css`, images and sounds) live in `static/`. Each
implementation keeps its own copy of the few framework-neutral modules (the
store, alarm, ticker and download/upload), so each one stands alone.

## Comparison

Measured 2026-12-05 with Chromium 145 on an Intel Core i5-1235U laptop, with 20
saved timers. `./tasks/measure.sh` builds everything and prints this table.

| Implementation | HTML + JS, KB (raw / gzip / brotli) | Source lines | Startup, ms | Add 100 timers, ms | JS heap idle / running, MB | Heap per timer, JS / DOM, bytes | DOM elements | Script time while running, ms/s |
|---|---|---|---|---|---|---|---|---|
| van-timer | $\color{#2da44e}\mathbf{13.9}$ / 5.8 / 5.1 | 597 | 98 | 56 | 0.85 / 1.70 | 5227 / 36526 | $\color{#2da44e}\mathbf{359}$ | 0.59 |
| react-timer | 230.3 / 72.2 / 62.3 | 535 | 171 | 354 | 1.49 / 2.75 | 9546 / 35942 | $\color{#2da44e}\mathbf{359}$ | 3.12 |
| react-imperative-timer | 193.6 / 61.6 / 53.0 | 558 | 157 | 345 | 1.42 / 2.66 | 8822 / 36359 | $\color{#2da44e}\mathbf{359}$ | 2.72 |
| svelte-timer | 68.3 / 26.1 / 23.4 | 526 | 122 | 119 | 1.26 / 2.18 | 11501 / 34523 | $\color{#2da44e}\mathbf{359}$ | 1.03 |
| solid-timer | 56.8 / 21.9 / 19.8 | 572 | 120 | 80 | 1.07 / 1.96 | 6956 / 34280 | $\color{#2da44e}\mathbf{359}$ | 0.81 |
| angular-timer | 133.8 / 44.3 / 39.7 | 553 | 144 | 2008 | 1.75 / 2.74 | 11855 / 36807 | 361 | 0.94 |
| morph-timer | 25.2 / 9.2 / 8.1 | 570 | 103 | 2350 | 0.75 / 1.81 | 538 / 36539 | 361 | 0.37 |
| morph-scoped-timer | 25.7 / 9.3 / 8.3 | 586 | 101 | 81 | 0.76 / 1.77 | 547 / 36535 | 362 | 0.39 |
| html-tag-timer | 15.4 / 6.0 / 5.2 | 580 | 90 | 47 | $\color{#2da44e}\mathbf{0.67}$ / 1.60 | $\color{#2da44e}\mathbf{253}$ / 36819 | 361 | 0.34 |
| malinajs | 18.0 / 7.4 / 6.5 | 512 | 99 | 67 | 0.86 / 1.71 | 4883 / 36072 | $\color{#2da44e}\mathbf{359}$ | $\color{#2da44e}\mathbf{0.24}$ |
| compiled-action | 15.0 / 5.7 / 4.9 | $\color{#2da44e}\mathbf{481}$ | 92 | 44 | 0.76 / 1.61 | 2836 / 35483 | 360 | 0.50 |
| tsx-action | 14.5 / 5.7 / 5.0 | 490 | 92 | 39 | 0.77 / 1.62 | 2927 / 33697 | 360 | 0.51 |
| tsx-class | 17.8 / 6.4 / 5.6 | 513 | 93 | 45 | 0.75 / 1.60 | 1185 / $\color{#2da44e}\mathbf{33694}$ | 360 | 0.48 |
| tsx-signal | 19.9 / 7.1 / 6.2 | 508 | 96 | 42 | 0.79 / 1.64 | 1858 / 33695 | 360 | 0.64 |
| tsx-closure | 17.1 / 6.3 / 5.6 | 490 | $\color{#2da44e}\mathbf{86}$ | 40 | 0.74 / 1.60 | 1149 / 33699 | 360 | 0.51 |
| _action | 14.2 / $\color{#2da44e}\mathbf{5.3}$ / 4.6 | 641 | 91 | $\color{#2da44e}\mathbf{36}$ | 0.70 / $\color{#2da44e}\mathbf{1.54}$ | 798 / 36167 | 379 | 0.34 |
| data-action | 14.4 / $\color{#2da44e}\mathbf{5.3}$ / 4.6 | 642 | 91 | 37 | 0.70 / $\color{#2da44e}\mathbf{1.54}$ | 795 / 36166 | 379 | 0.43 |
| stage-left | 15.8 / 5.9 / 5.1 | 568 | 97 | 48 | 0.77 / 1.62 | 2004 / 36829 | 401 | 0.38 |
| vanilla | 14.1 / $\color{#2da44e}\mathbf{5.3}$ / $\color{#2da44e}\mathbf{4.5}$ | 603 | 94 | 39 | 0.69 / $\color{#2da44e}\mathbf{1.54}$ | 729 / 37370 | 400 | 0.40 |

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
  in for a phone. Median of 7 runs. Every page starts from the same empty
  `<body>` and draws its header and footer from its script, so each one does
  the same work before its first frame. Runs vary by about ±10 ms, so smaller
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
  (535 against 558), add 100 timers in about the same time (354 ms against 345) and use
  the same heap. react-timer's extra 9 KB is React itself: `useEffectEvent` needs React
  19.2 or later, and 19.3 is that much bigger than the 19.0 the other one is on.
- **Angular sits between Solid and React.** It's written the way Angular's
  docs teach now: signals, `model()` two-way bindings and effects, with no
  zone.js. That's 553 lines, about React's. It loads 39.7 KB brotli, twice
  Solid's and three quarters of React's, and starts in 144 ms, against Solid's
  120 and React's 157–171. It keeps the most per timer, 11.9 KB of JS, about
  Svelte's. It takes 2 seconds to add 100 timers, but most of that is
  waiting: without zone.js, Angular renders a change on the next animation
  frame or timer task, not in the click, so each new card waits for one, and
  100 frames at 60 a second come to 1.7 seconds.
- **Startup is mostly the browser's own work.** Everything but Svelte, Solid,
  Angular and React draws its 20 timers in 86–103 ms. About half of that is the
  frame's style, layout and paint, which every page pays alike, so the
  scripts differ by only a few milliseconds. Svelte and Solid take 120–122 ms
  in this run (Solid took 109 in the one before), Angular 144 and React
  157–171.
- **The dependency-free versions are the smallest and lightest**, but not by
  much. VanJS and Malina.js are within 1–2 KB of them, with about the same heap.
- **Re-rendering everything has a cost, and scoping the render removes it.**
  morph-timer starts about as fast as any of them, but each new timer re-renders
  and morphs every timer, so the time to add one grows with the number there
  already are. Adding 100 takes 2.4 seconds, the slowest of all and about 7×
  React (345–354 ms); adding 20 took 120 ms. morph-scoped-timer renders only the
  new card, and adds 100 about 29× faster (81 ms). It costs 16 lines of code and
  0.1 KB. Both change the same DOM
  nodes, because idiomorph leaves unchanged nodes alone. The time goes to
  rendering the HTML and diffing it.
- **Once the render is scoped, the morph isn't needed.** html-tag-timer has
  the same actions as morph-scoped-timer. It sets `outerHTML`/`innerHTML` on
  the part that changed, and gives the focus back to the element with the same
  `id`. A start, stop or ring changes only the clock button, so that's all it
  replaces. Without idiomorph or the streaming templates, it's 5.2 KB brotli
  against 8.1, about the size of the hand-written ones, and it adds 100 timers
  about as fast as they do (47 ms against 36–48). It stays on html-template-tag 4.0.1: from 4.1 on, the
  tag checks the HTML so far against 444 attribute names for every value it
  fills in. That costs about 1 ms per card with the CPU slowed 4×, and tripled
  the time to add 20 timers (34 ms).
- **A compiler can write the hand-written version.** compiled-action's
  components read like Malina.js's (`{value}`, `@click={...}`, `{#if}`,
  `{#each}`), and they're the shortest of all, at 481 lines against Malina's 512.
  What they compile to is what _action has by hand: each component is a
  `<template>`, the elements it changes carry an `x`, and its handlers are
  `_click="name"` attributes on one listener. `npm run show src/Timer.xht`
  prints it. It comes to 4.9 KB brotli, against Malina's 6.5 and _action's 4.6,
  and adds 100 timers in 44 ms, against _action's 36. Its runtime, about
  190 lines next to the compiler, isn't counted, just as Malina's isn't. Each
  second, a running timer checks all 13 of its bindings and writes the one that
  changed, the time.
- **Types cost nothing at run time.** tsx-action compiles to the same code as
  compiled-action, from `.tsx` components that TypeScript checks: a misspelled
  attribute, a prop of the wrong type, or a `ref` on the wrong kind of element
  fails `tsc`. It's 490 lines against 481, and the same size and speed (5.0 KB
  brotli, 39 ms to add 100 timers against 44). In place of `{#if}` and `{#each}`, it
  compiles `{open && <X/>}` and `{list.map(x => <X/>)}`.
- **Closures made for each instance cost memory.** compiled-action and tsx-action make
  each component a function, so every timer gets its own copy of every function
  in it, and of every binding's getter: 2.8–2.9 KB per timer. tsx-class makes
  each component a class. Its handlers are methods, and each binding compiles
  to one function per class that every instance calls with itself as `this`.
  That's 1.2 KB per timer, 60% less, against Malina's 4.9 and _action's 0.8.
  What's left over _action is the bookkeeping for the bindings and the list,
  and the two closures App makes for each timer's `onDelete`. It costs `this.`
  everywhere, as _action does, 23 more lines, and 0.6 KB. And `render()` may
  only return JSX, since the functions it compiles to are made once and can't
  see its variables.
- **A compiler can take the closures out instead.** tsx-closure compiles
  tsx-action's own source, unchanged. It lifts each of a component's functions
  to module level as `(context) => (...args) => ...`, made once, and makes each
  variable those functions or the markup read a field of one context object:
  `toggle()` becomes `toggle($)()`, and `state` becomes `$.state`. A closure is
  made only while a handler runs. That's 1,149 bytes per timer, against
  tsx-class's 1,185 and tsx-action's 2,927, with none of tsx-class's `this.`:
  490 lines, the same as tsx-action. A timer keeps one context object in place
  of a class instance, and a `Bound` as tsx-class's does, less the label `for`
  and title `id`: the compiler can see that nothing reassigns the `id` they
  read, so it writes them once and doesn't keep them. It's 5.6 KB brotli, like
  tsx-class, and adds 100 timers as fast as tsx-action (40 ms against 39).
  The compiler is the cost: it asks TypeScript's checker what each name refers
  to, and comes to about 850 lines against tsx-action's 440. And a component's
  functions can't use `this`, since they become arrow functions.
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
  tsx-class checks all 13, but the script time doesn't show it (0.64 ms a
  second against 0.48 in this run, and 0.66 against 0.51 and 0.54 against 0.53
  in the two before, within that column's noise). Startup and adding timers are the same.
- **The DOM is most of a timer's memory, and it's about the same everywhere.**
  The JS each timer keeps varies twentyfold. html-tag-timer keeps the least,
  253 bytes, not much more than its saved data: it has no object per timer, and
  it builds cards from HTML strings and finds elements by `id` when it needs
  them, so it never holds one. The morph versions keep about 540 bytes, the
  hand-written ones 0.7–2 KB, VanJS and Malina about 5, React 9–10, and Svelte
  the most, 11.5. But each card's elements cost the browser 34–37 KB in every
  implementation, 3 to 100 times what the JS differs by. Counting both, a timer
  takes 34–38 KB in the template and hand-written versions, 40–41 KB in VanJS,
  Solid and Malina, and 44–45 KB in React and Svelte. The JSX versions keep the
  least DOM (33.7 KB): JSX drops the whitespace between tags, which leaves 9
  text nodes in a card instead of 26.
- **Dialogs that wait in the page add up.** _action and data-action used to keep
  each timer's settings dialog (12 sound choices) and the all-timers dialog in
  the page, 1,048 elements in all. Now, like the others, they create a dialog
  when it opens, and their card and dialog `<template>`s are made in their
  script rather than kept in the page. That brings them to 379, and adding
  timers got about a third faster. VanJS kept two empty `<div>`s for each place
  a dialog goes (419); it now has 359, like most of the others. What's left
  comes from the approach: the hand-written versions put each card's time in a
  `<span>` of its own, and the custom-element ones also wrap each card in an
  `<x-timer>`. None keeps an `<audio>` element: they all play the
  alarm with `new Audio()`.
- **A running timer costs next to nothing anywhere.** Every implementation shares
  one ticker and updates only the time's text, so 20 running timers take about
  3 ms or less of script time a second. The cheapest write the new time into the time's
  existing text node. VanJS replaces that node every second, and
  React, Svelte and Solid do more bookkeeping per update. This column is noisy:
  the same build can measure up to twice as much on one run as on another.
