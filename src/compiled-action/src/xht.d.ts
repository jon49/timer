declare module "*.xht" {
    // A component: its root element, or for one with more than one top-level
    // element, the `host` it filled.
    const Component: (props?: Record<string, unknown>, host?: Element) => Element
    export default Component
}
