// The user-facing behavior every implementation must share, checked in
// headless Chromium against the builds in dist/ (run ./tasks/build.sh first).
// See tasks/e2e.sh.
//
// The page contract the checks rely on, which is what a user sees:
// - header: a button labeled "Toggle theme" before "Add Timer", the logo
//   (also adds a timer), and buttons labeled "Options for all timers",
//   "Download timer data", "Upload timer data";
// - each timer is a top-level <article> in <main>. Its <header> holds, in
//   order, the pencil <label>, the input named title and the "Delete timer"
//   button. Then the clock button (Start, or Stop while running or ringing,
//   labeled "Click to start." or "Click to stop."), then the time: a button
//   titled "Edit time" that shows it (the countdown while running, 00:00:00
//   while ringing), and inputs named hours, minutes and seconds, shown
//   instead while it's being edited (or while it's zero, as a new timer's
//   is). Then "Restart" and "Timer options" buttons;
// - the header's <nav> and each card are a focusgroup ("toolbar"; the card's
//   "nomemory"), which Tab enters at Add Timer and at the clock.
// - dialogs are modal <dialog>s with a "Close" button.
import { chromium } from "playwright"
import { spawn } from "node:child_process"
import { writeFileSync, readFileSync, mkdtempSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

let root = new URL("..", import.meta.url).pathname
let port = 5198
let base = `http://localhost:${port}`

export let apps = [
    ["van-timer", "/van/"],
    ["react-timer", "/react/"],
    ["svelte-timer", "/svelte/"],
    ["solid-timer", "/solid/"],
    ["angular-timer", "/angular/"],
    ["html-tag-timer", "/html-tag/"],
    ["html-tag-async-timer", "/html-tag-async/"],
    ["html-tag-compiled", "/html-tag-compiled/"],
    ["_action", "/_action/"],
    ["vanilla", "/vanilla/"],
    ["astro-timer", "/astro/"],
    ["malinajs", "/malinajs/"],
    ["compiled-action", "/compiled-action/"],
    ["tsx-action", "/tsx-action/"],
    ["tsx-class", "/tsx-class/"],
    ["tsx-signal", "/tsx-signal/"],
    ["tsx-context", "/tsx-context/"],
    ["tsx-context-dom-traversal", "/tsx-context-dom-traversal/"],
]

// Uncaught errors on any page of the check running now; any fails it.
let pageErrors = []

let wait = ms => new Promise(r => setTimeout(r, ms))
let timer = (n = 1) => ({ id: n, hours: 0, minutes: 0, seconds: 0, title: "", sound: null })
let data = (timers, allowedSounds = []) => JSON.stringify({ sound: "random", allowedSounds, timers })

class Failure extends Error {}
function expect(cond, msg) { if (!cond) throw new Failure(msg) }

let cards = page => page.locator("main article:not(article article)")
let clockOf = card => card.locator("button[aria-label='Click to start.'], button[aria-label='Click to stop.']")
let timeOf = card => card.locator("button[title='Edit time']")
let timeText = async card => (await text(timeOf(card))).replace("✎", "").trim()
let text = async l => (await l.textContent()).trim()
let openDialogs = page => page.locator("dialog[open]")
let audios = page => page.evaluate(() => window.__audios.map(a => ({ src: new URL(a.src, location.href).pathname, paused: a.paused, loop: a.loop, volume: a.volume })))

async function open(browser, path, stored, { clock = false } = {}) {
    let context = await browser.newContext({ acceptDownloads: true })
    await context.addInitScript(stored => {
        // Every audio element or Audio() that plays, wherever it lives.
        window.__audios = []
        let play = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function () {
            if (!window.__audios.includes(this)) window.__audios.push(this)
            return play.call(this)
        }
        if (stored != null && !sessionStorage.seeded) {
            localStorage.timers = stored
            sessionStorage.seeded = 1
        }
    }, stored)
    let page = await context.newPage()
    page.setDefaultTimeout(4000)
    page.on("pageerror", e => pageErrors.push(e.message))
    if (clock) await page.clock.install()
    await page.goto(base + path)
    await page.waitForSelector("header button", { timeout: 5000 })
    await wait(150)
    return { context, page }
}

let stored = page => page.evaluate(() => JSON.parse(localStorage.timers))

// Clicks the time first if its inputs aren't showing.
async function setField(card, name, value) {
    let input = card.locator(`input[name=${name}]`)
    if (!(await input.isVisible())) await timeOf(card).click()
    await input.fill(value)
    await input.press("Tab")
    await wait(50)
    return input.inputValue()
}

let checks = {
    async "add timers from the button and the logo"(browser, path) {
        let { context, page } = await open(browser, path, data([]))
        await page.locator("header button", { hasText: "Add Timer" }).click()
        await page.locator("header img[alt='Timer Hourglass logo']").click()
        await wait(100)
        expect(await cards(page).count() === 2, `expected 2 timers, saw ${await cards(page).count()}`)
        let s = await stored(page)
        expect(s.timers.map(t => t.id).join() === "1,2", `ids ${s.timers.map(t => t.id)}`)
        let card = cards(page).first()
        expect(await text(clockOf(card)) === "Start", "new timer shows Start")
        expect(await card.locator("input[name=hours]").isVisible() && !(await timeOf(card).isVisible()),
            "a new timer shows the time's inputs")
        let order = await card.locator("header").evaluate(h => [...h.querySelectorAll("label, input, button")]
            .map(el => el.tagName === "BUTTON" ? el.getAttribute("aria-label") : el.tagName))
        expect(order.join() === "LABEL,INPUT,Delete timer", `the header holds ${order}`)
        await context.close()
    },

    async "the theme toggles, and stays toggled"(browser, path) {
        let { context, page } = await open(browser, path, data([timer(1)]))
        let scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
        let toggle = page.locator("header button[aria-label='Toggle theme']")
        let order = await page.locator("header nav button").evaluateAll(bs => bs.map(b => b.getAttribute("aria-label") ?? b.textContent.trim()))
        expect(order.indexOf("Toggle theme") === order.indexOf("Add Timer") - 1, `the toggle comes before Add Timer: ${order}`)
        expect(await scheme() === "light dark", `follows the system at first, ${await scheme()}`)
        await toggle.click()
        expect(await scheme() === "dark", `the light system's page turns dark, ${await scheme()}`)
        await page.reload()
        await page.waitForSelector("header button")
        expect(await scheme() === "dark", `still dark after a reload, ${await scheme()}`)
        await toggle.click()
        expect(await scheme() === "light", `and back to light, ${await scheme()}`)
        await context.close()
    },

    async "the time takes a click to edit, and a running timer keeps going"(browser, path) {
        let { context, page } = await open(browser, path, data([{ ...timer(1), seconds: 5 }]))
        let card = cards(page).first()
        let seconds = card.locator("input[name=seconds]")
        let time = timeOf(card)
        let clock = clockOf(card)
        expect(!(await seconds.isVisible()), "a timer with a time shows it, not the inputs")
        expect(await timeText(card) === "00:00:05", `time shows ${await timeText(card)}`)
        await clock.click()
        await wait(1200)
        await time.click()
        await wait(50)
        expect(await seconds.isVisible() && !(await time.isVisible()), "a click shows the inputs")
        let focused = await page.evaluate(() => document.activeElement?.getAttribute("name"))
        expect(focused === "hours", `and focuses hours, focused ${focused}`)
        await seconds.fill("30")
        await seconds.press("Tab")
        await wait(100)
        expect(!(await seconds.isVisible()) && await time.isVisible(), "leaving the inputs shows the time again")
        expect((await stored(page)).timers[0].seconds === 30, "the new time is saved")
        expect(await text(clock) === "Stop" && /^00:00:0[1-4]$/.test(await timeText(card)),
            `still running, shows ${await text(clock)} and ${await timeText(card)}`)
        await card.locator("button[aria-label=Restart]").click()
        await wait(300)
        expect(await timeText(card) === "00:00:30", `restart uses the new time, shows ${await timeText(card)}`)
        await clock.click()
        await wait(100)
        expect(await timeText(card) === "00:00:30", `stopped, shows ${await timeText(card)}`)

        for (let [key, minutes, shown] of [["Enter", "2", "00:02:30"], ["Escape", "3", "00:03:30"]]) {
            await time.click()
            await wait(50)
            let input = card.locator("input[name=minutes]")
            await input.fill(minutes)
            await input.press(key)
            await wait(100)
            expect(!(await seconds.isVisible()) && await time.isVisible(), `${key} shows the time again`)
            expect(await timeText(card) === shown, `${key} saves the time, shows ${await timeText(card)}`)
            let focused = await page.evaluate(() => document.activeElement?.tagName)
            if (key === "Enter") expect(await clock.evaluate(b => document.activeElement === b), `Enter focuses the clock, focused ${focused}`)
            else expect(focused === "BODY", `Escape leaves nothing focused, focused ${focused}`)
        }
        await context.close()
    },

    async "edit, validate and save title and time"(browser, path) {
        let { context, page } = await open(browser, path, data([timer(1)]))
        let card = cards(page).first()
        await setField(card, "title", "Tea")
        expect(await setField(card, "seconds", "5") === "05", "seconds shown as 05")
        expect(await setField(card, "minutes", "60") === "", "minutes 60 reverted")
        expect(await setField(card, "minutes", "59") === "59", "minutes 59 kept")
        expect(await setField(card, "hours", "24") === "", "hours 24 reverted")
        expect(await setField(card, "hours", "23") === "23", "hours 23 kept")
        expect(await setField(card, "seconds", "-1") === "05", "seconds -1 reverted")
        expect(await setField(card, "seconds", "0") === "", "seconds 0 shown empty")
        let t = (await stored(page)).timers[0]
        expect(t.title === "Tea" && t.hours === 23 && t.minutes === 59 && t.seconds === 0, `saved ${JSON.stringify(t)}`)
        await page.reload()
        await page.waitForSelector("main article")
        card = cards(page).first()
        expect(await card.locator("input[name=title]").inputValue() === "Tea", "title after reload")
        expect(await card.locator("input[name=hours]").inputValue() === "23", "hours after reload")
        expect(await card.locator("input[name=minutes]").inputValue() === "59", "minutes after reload")
        await context.close()
    },

    async "count down, ring, stop and restart"(browser, path) {
        let { context, page } = await open(browser, path, data([{ ...timer(1), seconds: 2, sound: "forest" }]))
        let card = cards(page).first()
        let clock = clockOf(card)
        let restart = card.locator("button[aria-label=Restart]")
        expect(await clock.getAttribute("aria-label") === "Click to start.", "stopped aria-label")
        expect(!(await restart.isVisible()), "restart hidden when stopped")
        expect(await timeText(card) === "00:00:02", `stopped, the time shows ${await timeText(card)}`)
        await clock.click()
        await wait(300)
        expect(await text(clock) === "Stop", `running, the clock shows ${await text(clock)}`)
        expect(/^00:00:0[12]$/.test(await timeText(card)), `running, the time shows ${await timeText(card)}`)
        expect(await clock.getAttribute("aria-label") === "Click to stop.", "running aria-label")
        expect(await restart.isVisible(), "restart visible while running")
        await wait(2300)
        expect(await text(clock) === "Stop", `alarm shows ${await text(clock)}`)
        expect(await timeText(card) === "00:00:00", `ringing, the time shows ${await timeText(card)}`)
        expect(await clock.evaluate(b => document.activeElement === b && b.matches(":focus-visible")),
            "alarm focuses the clock with its focus ring, though Start was clicked")
        expect(await clock.getAttribute("title") === "Forest", `alarm title ${await clock.getAttribute("title")}`)
        let a = (await audios(page)).at(-1)
        expect(a?.src === "/media/forest.wav" && !a.paused && a.loop, `audio ${JSON.stringify(a)}`)
        expect(a.volume <= 0.02, `fades in from quiet, volume ${a.volume}`)
        expect(await page.locator("audio").count() === 0, "plays with new Audio(), not an <audio> element")
        await clock.click()
        await wait(100)
        expect(await text(clock) === "Start", "Stop returns to Start")
        expect(await timeText(card) === "00:00:02", `stopped, the time shows ${await timeText(card)} again`)
        expect((await audios(page)).every(a => a.paused), "audio stops")
        expect(!(await restart.isVisible()), "restart hidden again")

        await setField(card, "seconds", "10")
        await clock.click()
        await wait(2200)
        let before = await timeText(card)
        await restart.click()
        await wait(300)
        let after = await timeText(card)
        expect(/^00:00:0[78]$/.test(before) && after === "00:00:10", `restart ${before} -> ${after}`)
        await clock.click()
        await context.close()
    },

    // The countdown runs from the moment Start was clicked, not from the whole
    // second, though another timer's ticks fall at another point in the second.
    async "the countdown shows 00:00:00 only when it rings"(browser, path) {
        let { context, page } = await open(browser, path,
            data([{ ...timer(1), minutes: 1 }, { ...timer(2), seconds: 2, sound: "forest" }]), { clock: true })
        let [other, card] = [cards(page).nth(0), cards(page).nth(1)]
        // 100 ms into a second.
        let now = await page.evaluate(() => Date.now())
        await page.clock.pauseAt(Math.ceil(now / 1e3) * 1e3 + 1100)
        await clockOf(other).click()
        await page.clock.runFor(800)
        await clockOf(card).click()
        await page.clock.runFor(1600)
        expect(await text(clockOf(card)) === "Stop" && await timeText(card) === "00:00:01",
            `0.4 s before it rings, the time shows ${await timeText(card)}`)
        await page.clock.runFor(500)
        expect(await timeText(card) === "00:00:00", `ringing, the time shows ${await timeText(card)}`)
        let a = (await audios(page)).at(-1)
        expect(a?.src === "/media/forest.wav" && !a.paused, `audio ${JSON.stringify(a)}`)
        await context.close()
    },

    // Also when the timer's sound is one this version doesn't have, which
    // rings without a sound.
    async "alarm stops itself after 2 minutes"(browser, path) {
        for (let sound of [null, "gone"]) {
            let { context, page } = await open(browser, path, data([{ ...timer(1), seconds: 1, sound }]), { clock: true })
            let card = cards(page).first()
            let clock = clockOf(card)
            await clock.click()
            await page.clock.runFor(2000)
            expect(await text(clock) === "Stop" && await timeText(card) === "00:00:00",
                `${sound}: rings, shows ${await text(clock)} and ${await timeText(card)}`)
            await page.clock.runFor(118_000)
            expect(await text(clock) === "Stop", `${sound}: still ringing before 2 minutes`)
            await page.clock.runFor(4000)
            expect(await text(clock) === "Start", `${sound}: after 2 minutes shows ${await text(clock)}`)
            expect((await audios(page)).every(a => a.paused), `${sound}: audio stopped`)
            await context.close()
        }
    },

    async "Default and Random sounds pick from the allowed sounds"(browser, path) {
        for (let [sound, allowed, expected] of [[null, ["waves"], "/media/waves.wav"], ["random", ["sea"], "/media/sea.wav"]]) {
            let { context, page } = await open(browser, path, data([{ ...timer(1), seconds: 1, sound }], allowed))
            let clock = clockOf(cards(page).first())
            await clock.click()
            await wait(1600)
            let a = (await audios(page)).at(-1)
            expect(a?.src === expected && !a.paused, `${sound ?? "Default"} with ${allowed} played ${JSON.stringify(a)}`)
            expect(await clock.getAttribute("title") === (expected.includes("sea") ? "Sea" : "Waves"), `title ${await clock.getAttribute("title")}`)
            await context.close()
        }
    },

    async "timer options: choose a sound"(browser, path) {
        let { context, page } = await open(browser, path, data([timer(1), timer(2)]))
        let card = cards(page).nth(1)
        await card.locator("button[aria-label='Timer options']").click()
        await page.waitForSelector("dialog[open]")
        let dialog = openDialogs(page)
        expect(await dialog.locator("h2").textContent() === "Options", "title Options")
        let radios = dialog.locator("input[type=radio]")
        expect(await radios.count() === 16, `16 sound choices, saw ${await radios.count()}`)
        expect(await dialog.locator("input[type=radio][value=default]").isChecked(), "Default checked")
        await dialog.locator("label", { hasText: "Random" }).click()
        await dialog.locator("input[type=radio][value=forest]").check()
        await dialog.locator("button[aria-label=Close]").click()
        await wait(150)
        expect(await openDialogs(page).count() === 0, "Close button closes")
        let s = await stored(page)
        expect(s.timers[1].sound === "forest" && s.timers[0].sound === null, `saved ${s.timers.map(t => t.sound)}`)
        await card.locator("button[aria-label='Timer options']").click()
        await page.waitForSelector("dialog[open]")
        expect(await openDialogs(page).locator("input[type=radio][value=forest]").isChecked(), "reopens with Forest")
        await openDialogs(page).locator("input[type=radio][value=default]").check()
        await page.keyboard.press("Escape")
        await wait(150)
        expect(await openDialogs(page).count() === 0, "Escape closes")
        expect((await stored(page)).timers[1].sound === null, "Default saves null")
        await context.close()
    },

    async "options for all timers: allowed sounds"(browser, path) {
        let { context, page } = await open(browser, path, data([timer(1)]))
        let openIt = async () => {
            await page.locator("header button[aria-label='Options for all timers']").click()
            await page.waitForSelector("dialog[open]")
            return openDialogs(page)
        }
        let dialog = await openIt()
        expect(await dialog.locator("h2").textContent() === "Options for All Timers", "title")
        let boxes = dialog.locator("input[type=checkbox]")
        expect(await boxes.count() === 14, `14 sounds (no Random), saw ${await boxes.count()}`)
        let toggle = dialog.locator("button", { hasText: /Select All|Deselect All/ })
        expect(await text(toggle) === "Select All", `toggle reads ${await text(toggle)}`)
        await toggle.click()
        await wait(100)
        expect(await dialog.locator("input[type=checkbox]:checked").count() === 14, "Select All checks all")
        expect((await stored(page)).allowedSounds.length === 14, "saves all 14")
        expect(await text(toggle) === "Deselect All", "toggle then reads Deselect All")
        await dialog.locator("input[value=sea]").uncheck()
        await wait(100)
        let s = await stored(page)
        expect(s.allowedSounds.length === 13 && !s.allowedSounds.includes("sea"), `unchecking saves ${s.allowedSounds}`)
        expect(await text(toggle) === "Select All", "toggle back to Select All")
        await page.mouse.click(5, 5)
        await wait(150)
        expect(await openDialogs(page).count() === 0, "backdrop click closes")
        dialog = await openIt()
        expect(await dialog.locator("input[type=checkbox]:checked").count() === 13, "reopens with saved state")
        await toggle.click()
        await wait(50)
        await dialog.locator("button", { hasText: "Deselect All" }).click()
        await wait(100)
        expect((await stored(page)).allowedSounds.length === 0, "Deselect All saves none")
        await dialog.locator("button[aria-label=Close]").click()
        await wait(150)
        expect(await openDialogs(page).count() === 0, "Close button closes")
        await page.reload()
        dialog = await openIt()
        expect(await dialog.locator("input[type=checkbox]:checked").count() === 0, "none after reload")
        await context.close()
    },

    async "delete a timer"(browser, path) {
        let { context, page } = await open(browser, path, data([timer(1), { ...timer(2), title: "Two" }, timer(3)]))
        await cards(page).nth(0).locator("button[aria-label='Delete timer']").click()
        await wait(100)
        expect(await cards(page).count() === 2, "two left")
        expect(await cards(page).first().locator("input[name=title]").inputValue() === "Two", "the right one went")
        expect((await stored(page)).timers.map(t => t.id).join() === "2,3", "removed from storage")
        await page.locator("header button", { hasText: "Add Timer" }).click()
        await wait(100)
        expect((await stored(page)).timers.map(t => t.id).join() === "2,3,4", "next id after the highest")
        await context.close()
    },

    async "download and upload timer data"(browser, path) {
        let saved = data([{ ...timer(1), title: "Saved", minutes: 3 }], ["sea"])
        let { context, page } = await open(browser, path, saved)
        let [download] = await Promise.all([
            page.waitForEvent("download"),
            page.locator("header button[aria-label='Download timer data']").click(),
        ])
        expect(download.suggestedFilename() === "timers.json", `file name ${download.suggestedFilename()}`)
        let file = JSON.parse(readFileSync(await download.path(), "utf8"))
        expect(JSON.stringify(file) === JSON.stringify(JSON.parse(saved)), `downloaded ${JSON.stringify(file)}`)

        let dir = mkdtempSync(join(tmpdir(), "timer-e2e-"))
        let upload = join(dir, "upload.json")
        writeFileSync(upload, data([{ ...timer(5), title: "Uploaded", seconds: 7 }, timer(6)]))
        let [chooser] = await Promise.all([
            page.waitForEvent("filechooser"),
            page.locator("header button[aria-label='Upload timer data']").click(),
        ])
        await Promise.all([page.waitForEvent("load"), chooser.setFiles(upload)])
        await page.waitForSelector("main article")
        await wait(150)
        expect(await cards(page).count() === 2, `uploaded timers shown, saw ${await cards(page).count()}`)
        expect(await cards(page).first().locator("input[name=title]").inputValue() === "Uploaded", "uploaded title")
        expect(await cards(page).first().locator("input[name=seconds]").inputValue() === "07", "uploaded seconds")

        let bad = join(dir, "bad.json")
        writeFileSync(bad, JSON.stringify({ nope: true }))
        let alerted = new Promise(resolve => page.once("dialog", d => { resolve(d.message()); d.dismiss() }))
        let [chooser2] = await Promise.all([
            page.waitForEvent("filechooser"),
            page.locator("header button[aria-label='Upload timer data']").click(),
        ])
        await chooser2.setFiles(bad)
        expect(await alerted === "Invalid timer data file.", "invalid file alerts")
        expect((await stored(page)).timers.length === 2, "invalid file changes nothing")
        await context.close()
    },

    async "Tab moves from group to group, the arrows within one"(browser, path) {
        let set = n => ({ ...timer(n), seconds: 5 })
        let { context, page } = await open(browser, path, data([set(1), set(2), set(3)]))
        // The focused control's card (-1 outside them) and its name.
        let focused = () => page.evaluate(() => {
            let all = [...document.querySelectorAll("main article")].filter(a => !a.parentElement.closest("article"))
            let el = document.activeElement
            return `${all.findIndex(a => a.contains(el))} ${el.getAttribute("aria-label") || el.title || el.name || el.textContent.trim()}`
        })
        let press = async (key, want, why) => {
            await page.keyboard.press(key)
            let saw = await focused()
            expect(saw === want, `${why}: ${key} focuses "${want}", saw "${saw}"`)
        }
        await page.locator("header button", { hasText: "Add Timer" }).focus()
        await press("ArrowRight", "-1 Options for all timers", "the arrows move along the header")
        await press("ArrowLeft", "-1 Add Timer", "and back")
        await press("ArrowLeft", "-1 Toggle theme", "to its first button")
        await press("Tab", "0 Click to start.", "Tab leaves the header for the first timer's clock")
        await press("ArrowRight", "0 Edit time", "after the clock, the time")
        await press("ArrowRight", "0 Timer options", "then its options, past the hidden Restart")
        await press("ArrowRight", "0 Timer options", "and no further")
        await press("ArrowLeft", "0 Edit time", "back to the time")
        await press("ArrowLeft", "0 Click to start.", "the clock")
        await press("ArrowLeft", "0 Delete timer", "before the clock, Delete")
        await press("ArrowLeft", "0 title", "and the title")
        await press("Tab", "0 Delete timer", "Tab in an input goes on to the next control")
        await press("Tab", "1 Click to start.", "a card is one stop for Tab, at its clock")
        await press("Tab", "2 Click to start.", "the third card")
        await press("ArrowRight", "2 Edit time", "the third card's time")
        await press("Shift+Tab", "1 Click to start.", "Shift+Tab goes back a card")
        await press("Shift+Tab", "0 Click to start.", "landing on its clock, wherever the focus last was")
        await press("Shift+Tab", "-1 Toggle theme", "and back into the header where it left")
        await timeOf(cards(page).first()).click()
        await press("ArrowRight", "0 hours", "the arrows in an input stay in it")
        await press("ArrowLeft", "0 hours", "either way")
        await context.close()
    },

    async "Enter on Add Timer adds a timer"(browser, path) {
        let { context, page } = await open(browser, path, data([timer(1)]))
        let addTimer = page.locator("header button", { hasText: "Add Timer" })
        await addTimer.focus()
        await page.keyboard.press("Enter")
        await wait(100)
        expect(await cards(page).count() === 2, `Enter on Add Timer adds a timer, saw ${await cards(page).count()}`)
        await context.close()
    },

    async "the footer links to the credits, which credit every sound"(browser, path) {
        let { context, page } = await open(browser, path, null)
        await page.locator("header button[aria-label='Options for all timers']").click()
        await page.waitForSelector("dialog[open]")
        let sounds = await openDialogs(page).evaluate(d =>
            Array.from(d.querySelectorAll("input[type=checkbox]"), i => i.labels[0].textContent.trim()))
        await page.keyboard.press("Escape")
        await wait(150)
        let link = page.locator("footer a", { hasText: "Credits" })
        expect(await link.count() === 1, `one Credits link in the footer, saw ${await link.count()}`)
        await link.click()
        await page.waitForSelector("main h1")
        expect(await text(page.locator("main h1")) === "Credits", "the credits page opens")
        expect(new URL(page.url()).pathname.startsWith(path), `the credits are under ${path}, at ${page.url()}`)
        let credited = (await page.locator("dt").allTextContents()).flatMap(t => t.trim().split(/, | and /))
        let missing = sounds.filter(s => !credited.includes(s))
        expect(sounds.length > 0 && missing.length === 0, `every sound is credited, missing ${missing}`)
        await page.locator("nav a", { hasText: "Back to the timers" }).click()
        await page.waitForSelector("header button[aria-label='Options for all timers']")
        expect(new URL(page.url()).pathname === path, `back to ${path}, at ${page.url()}`)
        await context.close()
    },
}

export async function run(only) {
    // Not through npx: killing npx would leave the server it started running.
    let server = spawn(join(root, "node_modules/.bin/serve"), ["-l", String(port), join(root, "dist")], { cwd: root, stdio: "ignore" })
    await wait(1500)
    let browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] })
    let failures = 0
    try {
        for (let [name, path] of apps.filter(([name]) => !only?.length || only.includes(name))) {
            console.log(name)
            for (let [check, fn] of Object.entries(checks)) {
                pageErrors = []
                try {
                    await fn(browser, path)
                    expect(pageErrors.length === 0, `page error: ${pageErrors[0]}`)
                    console.log(`  ok   ${check}`)
                } catch (e) {
                    failures++
                    console.log(`  FAIL ${check}: ${e instanceof Failure ? e.message : e.message.split("\n")[0]}`)
                }
            }
        }
    } finally {
        await browser.close()
        server.kill()
    }
    console.log(failures ? `\n${failures} failed` : "\nall passed")
    return failures
}

if (import.meta.url === `file://${process.argv[1]}`) {
    process.exit(await run(process.argv.slice(2)) ? 1 : 0)
}
