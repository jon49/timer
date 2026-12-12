// The page's header, main and footer. They're made here, not in index.html,
// so that every implementation starts from the same empty <body>. As an html
// template, the compiler takes the whitespace out from between its tags.
import { html } from "../compiler/runtime.ts"

document.body.insertAdjacentHTML("afterbegin", html`
  <header>
    <nav focusgroup="toolbar">
      <ul>
        <li class="pb-0 pt-0">
          <h1 class="m-0">
            <img _click="addTimer" class="pointer" src="images/timer.svg" alt="Timer Hourglass logo"
              style="height: 2em; width: 1.56em;">
          </h1>
        </li>
      </ul>
      <ul>
        <li><button class="theme-toggle" aria-label="Toggle theme" title="Toggle theme"></button></li>
        <li><button _click="addTimer" focusgroupstart>Add Timer</button></li>
        <li><button _click="openGlobalSettings" aria-label="Options for all timers">&#9881;</button></li>
        <li><button _click="downloadData" aria-label="Download timer data" title="Download timer data">&#11015;</button></li>
        <li><button _click="uploadData" aria-label="Upload timer data" title="Upload timer data">&#11014;</button></li>
      </ul>
    </nav>
  </header>

  <main id="app">
    <section id="timers" class="grid timer-cards"></section>
    <div id="dialog"></div>
  </main>

  <footer>
    <a href="https://github.com/jon49/timer/tree/master/src/html-tag-compiled">Source Code</a>
    <br>
    <small>Created with HTML templates compiled at build time and
      <a href="https://github.com/jon49/jon49-web">@jon49/web</a></small>
    <br>
    <small><a href="credits.html">Credits</a></small>
  </footer>
`)
