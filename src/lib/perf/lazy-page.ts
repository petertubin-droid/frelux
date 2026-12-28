import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * React.lazy with a `preload()` the route table can call before a click.
 *
 * The page download is shared: warming a page on hover and React opening it
 * on click use one promise, so a warmed page renders without a second
 * request. A failed download is forgotten, so the next hover or click tries
 * again instead of replaying the failure.
 */
// `any` props mirror React.lazy's own signature, so any page component fits.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type PreloadableComponent<T extends ComponentType<any>> =
  LazyExoticComponent<T> & { preload: () => Promise<{ default: T }> };

export function lazyPage<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): PreloadableComponent<T> {
  let pending: Promise<{ default: T }> | null = null;
  const load = () => {
    if (!pending) {
      pending = factory().catch((error) => {
        pending = null;
        throw error;
      });
    }
    return pending;
  };
  const Component = lazy(load) as PreloadableComponent<T>;
  Component.preload = load;
  return Component;
}

/* eslint-enable @typescript-eslint/no-explicit-any */

/** The preload of a component made by {@link lazyPage}, if it is one. */
export function preloadOf(type: unknown): (() => Promise<unknown>) | null {
  if (!type || (typeof type !== "object" && typeof type !== "function")) return null;
  const preload = (type as { preload?: unknown }).preload;
  return typeof preload === "function" ? (preload as () => Promise<unknown>) : null;
}
