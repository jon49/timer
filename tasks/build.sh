rm -rf dist

mkdir dist

(cd src/stage-left/ && npm run build) &

(cd src/vanilla/ && npm run build) &

(cd src/react-timer/ && npm run build) &

(cd src/react-imperative-timer/ && npm run build) &

(cd src/data-action/ && npm run build) &

(cd src/_action/ && npm run build) &

(cd src/svelte-timer/ && npm run build) &

(cd src/solid-timer/ && npm run build) &

(cd src/angular-timer/ && npm run build) &

(cd src/morph-timer/ && npm run build) &

(cd src/morph-scoped-timer/ && npm run build) &

(cd src/html-tag-timer/ && npm run build) &

(cd src/html-tag-async-timer/ && npm run build) &

(cd src/malinajs/ && npm run build) &

(cd src/compiled-action/ && npm run build) &

(cd src/tsx-action/ && npm run build) &

(cd src/tsx-class/ && npm run build) &

(cd src/tsx-signal/ && npm run build) &

# The main site too, after: Vite won't run two builds of one project at once.
(cd src/tsx-context/ && npm run build && npm run build:main) &
(cd src/tsx-context-dom-traversal/ && npm run build) &

(cd src/van-timer/ && npm run build) &

(cd src/astro-timer/ && npm run build) &

wait

# Give the files without a hash in their name one in their URL.
node tasks/version-assets.mjs
