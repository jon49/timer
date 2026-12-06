// main.css styles a dialog's Close button by rel="prev", which isn't a
// button's attribute in HTML, so Astro's types need telling.
declare namespace astroHTML.JSX {
    interface ButtonHTMLAttributes {
        rel?: string
    }
}
