// dom-accessibility-api (a Testing Library dependency) ships types that the
// app's "bundler" module resolution can't find through its package exports.
declare module "dom-accessibility-api" {
  export function computeAccessibleName(
    root: Element,
    options?: Record<string, unknown>,
  ): string;
}
