# Timer

A timer page which allows multiple timers to run at the same time.

[The website can be accessed here.](https://jon49.github.io/timer/)

## Implementations

The same app is written fifteen times, once per directory in `src/`, to compare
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
| [morph-timer](src/morph-timer) | `/morph/` | Every change renders the whole app with [html-template-tag-stream](https://github.com/jon49/html-template-tag-async) and [idiomorph](https://github.com/bigskysoftware/idiomorph) morphs it in. `_click`/`_change`/`_load` actions come from [@jon49/web](https://github.com/jon49/jon49-web). |
| [morph-scoped-timer](src/morph-scoped-timer) | `/morph-scoped/` | The same, except each action renders and morphs only what it changed: one timer's card, or the open dialog. |
| [html-tag-timer](src/html-tag-timer) | `/` and `/html-tag/` | The same actions as morph-scoped-timer, with no morphing. Each renders only what it changed (one timer's clock or time, or the dialog) with [html-template-tag](https://github.com/AntonioVdlC/html-template-tag) and swaps it in with `outerHTML`/`innerHTML`. The main site. |
| [malinajs](src/malinajs) | `/malinajs/` | [Malina.js](https://malinajs.github.io/) components, compiled with Rollup. |
| [compiled-action](src/compiled-action) | `/compiled-action/` | Malina-like `.xht` components, compiled by [its own small compiler](src/compiled-action/compiler) into what _action is written as by hand: a `<template>`, `x` elements and `_click` actions, plus one list of bindings per component that writes only what changed. |
| [tsx-action](src/tsx-action) | `/tsx-action/` | The same compiled code, written as typed `.tsx` components: TypeScript checks the markup against the DOM's own element types, and [the compiler](src/tsx-action/compiler) reads it with TypeScript's parser. |
| [_action](src/_action) | `/_action/` | `<template>` clones and a small `_click="method"` attribute dispatcher. |
| [data-action](src/data-action) | `/data-action/` | The same, with `data-action="method"` attributes. |
| [stage-left](src/stage-left) | `/stage-left/` | Custom elements rendered with the `stage-left` template library in the directory. |
| [vanilla](src/vanilla) | `/vanilla/` | Custom elements and DOM APIs only. |

Shared assets ([nimble.css](https://github.com/Leftium/nimble.css), `main.css`, images and sounds) live in `static/`. Each
implementation keeps its own copy of the few framework-neutral modules (the
store, alarm, ticker and download/upload), so each one stands alone.

## Comparison

Measured 2026-12-03 with Chromium 145 on an Intel Core i5-1235U laptop, with 20
saved timers. `./tasks/measure.sh` builds everything and prints this table.

| Implementation | HTML + JS, KB (raw / gzip / brotli) | Source lines | Startup, ms | Add 20 timers, ms | JS heap idle / running, MB | DOM elements | Script time while running, ms/s |
|---|---|---|---|---|---|---|---|
| van-timer | $\color{#2da44e}\mathbf{13.9}$ / 5.8 / 5.1 | 616 | 46 | 14 | 0.86 / 1.72 | $\color{#2da44e}\mathbf{359}$ | 0.48 |
| react-timer | 230.3 / 72.2 / 62.3 | 577 | 114 | 57 | 1.48 / 2.74 | $\color{#2da44e}\mathbf{359}$ | 2.60 |
| react-imperative-timer | 193.6 / 61.6 / 53.0 | 582 | 105 | 57 | 1.42 / 2.65 | $\color{#2da44e}\mathbf{359}$ | 2.38 |
| svelte-timer | 68.3 / 26.1 / 23.4 | 547 | 69 | 31 | 1.25 / 2.18 | $\color{#2da44e}\mathbf{359}$ | 1.15 |
| solid-timer | 56.8 / 21.9 / 19.8 | 594 | 63 | 22 | 1.06 / 1.96 | $\color{#2da44e}\mathbf{359}$ | 0.60 |
| morph-timer | 25.2 / 9.2 / 8.1 | 784 | 49 | 122 | 0.75 / 1.80 | 361 | 0.37 |
| morph-scoped-timer | 25.7 / 9.3 / 8.3 | 805 | 56 | 17 | 0.75 / 1.77 | 362 | 0.33 |
| html-tag-timer | 15.3 / 6.0 / 5.2 | 804 | 81 | 13 | $\color{#2da44e}\mathbf{0.66}$ / 1.60 | 361 | 0.34 |
| malinajs | 18.0 / 7.4 / 6.5 | 530 | 47 | 16 | 0.85 / 1.71 | $\color{#2da44e}\mathbf{359}$ | $\color{#2da44e}\mathbf{0.19}$ |
| compiled-action | 15.0 / 5.7 / 4.9 | $\color{#2da44e}\mathbf{497}$ | 42 | 10 | 0.75 / 1.61 | 360 | 0.49 |
| tsx-action | 14.5 / 5.7 / 5.0 | 507 | $\color{#2da44e}\mathbf{41}$ | $\color{#2da44e}\mathbf{9}$ | 0.76 / 1.61 | 360 | 0.49 |
| _action | 14.5 / 5.4 / 4.6 | 659 | 42 | 10 | 0.69 / $\color{#2da44e}\mathbf{1.54}$ | 381 | 0.30 |
| data-action | 14.7 / 5.4 / 4.6 | 657 | 67 | $\color{#2da44e}\mathbf{9}$ | 0.69 / $\color{#2da44e}\mathbf{1.54}$ | 381 | 0.38 |
| stage-left | 15.7 / 5.9 / 5.1 | 766 | 51 | $\color{#2da44e}\mathbf{9}$ | 0.77 / 1.62 | 401 | 0.39 |
| vanilla | 14.1 / $\color{#2da44e}\mathbf{5.3}$ / $\color{#2da44e}\mathbf{4.5}$ | 629 | 43 | $\color{#2da44e}\mathbf{9}$ | 0.68 / $\color{#2da44e}\mathbf{1.54}$ | 400 | 0.35 |

Lower is better in every column, and the best in each is in bold green.

What each column measures:

- **HTML + JS**: the page and every script and stylesheet it loads, less what
  all of them share (nimble, `main.css`, images, sounds). Compressed with gzip -9
  and brotli 11.
- **Source lines**: non-blank lines of the app's own code and `index.html`. About
  200 of them are the shared modules every implementation copies.
- **Startup**: from navigation until all 20 timers are on the page, with the CPU
  slowed 4× to stand in for a phone. Median of 7 runs. Runs vary by about
  ±20 ms, so smaller differences are noise.
- **Add 20 timers**: clicking Add Timer 20 times on an empty page, waiting for
  each new timer to appear. CPU slowed 4×, median of 3 runs.
- **JS heap**: used heap after garbage collection, first with all timers
  stopped, then with all 20 counting down.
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
  (577 against 582), add timers as fast (57 ms each) and use the same
  heap. react-timer's extra 9 KB is React itself: `useEffectEvent` needs React
  19.2 or later, and 19.3 is that much bigger than the 19.0 the other one is on.
- **The dependency-free versions are the smallest and lightest**, but not by
  much. VanJS and Malina.js are within 1–2 KB of them, with about the same heap.
- **Re-rendering everything has a cost, and scoping the render removes it.**
  morph-timer starts about as fast as any of them, but each new timer re-renders
  and morphs every timer, so adding 20 takes the longest of all, over twice as
  long as React (122 ms against 57 ms). morph-scoped-timer renders only the new
  card, and adds them about 7× faster (17 ms). It costs 21 lines of code and
  0.1 KB. Both change the same DOM
  nodes, because idiomorph leaves unchanged nodes alone. The time goes to
  rendering the HTML and diffing it.
- **Once the render is scoped, the morph isn't needed.** html-tag-timer has
  the same actions as morph-scoped-timer. It sets `outerHTML`/`innerHTML` on
  the part that changed, and gives the focus back to the element with the same
  `id`. A start, stop or ring changes only the clock button, so that's all it
  replaces. Without idiomorph or the streaming templates, it's 5.2 KB brotli
  against 8.1, about the size of the hand-written ones, and it adds 20 timers
  about as fast as they do (13 ms against 9–10). It stays on html-template-tag 4.0.1: from 4.1 on, the
  tag checks the HTML so far against 444 attribute names for every value it
  fills in. That costs about 1 ms per card with the CPU slowed 4×, and tripled
  the time to add 20 timers (34 ms).
- **A compiler can write the hand-written version.** compiled-action's
  components read like Malina.js's (`{value}`, `@click={...}`, `{#if}`,
  `{#each}`), and they're the shortest of all, at 497 lines against Malina's 530.
  What they compile to is what _action has by hand: each component is a
  `<template>`, the elements it changes carry an `x`, and its handlers are
  `_click="name"` attributes on one listener. `npm run show src/Timer.xht`
  prints it. It comes to 4.9 KB brotli, against Malina's 6.5 and _action's 4.6,
  and adds 20 timers as fast as _action (10 ms each). Its runtime, about
  200 lines next to the compiler, isn't counted, just as Malina's isn't. Each
  second, a running timer checks all 13 of its bindings and writes the one that
  changed, the time.
- **Types cost nothing at run time.** tsx-action compiles to the same code as
  compiled-action, from `.tsx` components that TypeScript checks: a misspelled
  attribute, a prop of the wrong type, or a `ref` on the wrong kind of element
  fails `tsc`. It's 507 lines against 497, and the same size and speed (5.0 KB
  brotli, 9 ms to add 20 timers). In place of `{#if}` and `{#each}`, it
  compiles `{open && <X/>}` and `{list.map(x => <X/>)}`.
- **Dialogs that wait in the page add up.** _action and data-action used to keep
  each timer's settings dialog (12 sound choices) and the all-timers dialog in
  the page, 1,048 elements in all. Now, like the others, they create a dialog
  when it opens. That brings them to 378, and adding timers got about a third
  faster. VanJS kept two empty `<div>`s for each place a dialog goes (419); it
  now has 359, like most of the others. What's left comes from the approach:
  the custom-element versions wrap each card in an `<x-timer>`, and a few pages
  have a `<template>` or two. None keeps an `<audio>` element: they all play the
  alarm with `new Audio()`.
- **A running timer costs next to nothing anywhere.** Every implementation shares
  one ticker and updates only the time's text, so 20 running timers take 2.6 ms
  or less of script time a second. The cheapest write the new time into the time's
  existing text node. VanJS replaces that node every second, and
  React, Svelte and Solid do more bookkeeping per update. This column is noisy:
  the same build can measure up to twice as much on one run as on another.
