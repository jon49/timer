import { defineConfig } from "astro/config"

export default defineConfig({
    publicDir: "../../static",
    // Where the other builds put their hashed files, which
    // tasks/version-assets.mjs knows to leave alone.
    build: { assets: "assets" },
    devToolbar: { enabled: false },
})
