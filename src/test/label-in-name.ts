import { computeAccessibleName } from "dom-accessibility-api";

/**
 * Text a sighted user sees on a control. aria-hidden text still shows on
 * screen, so it counts (a hidden wordmark inside a relabelled logo link is the
 * classic mismatch); screen-reader-only text, keyboard-shortcut hints and hidden count badges don't.
 */
export function visibleText(el: Element): string {
  let out = "";
  el.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) out += node.textContent ?? "";
    else if (node instanceof Element) {
      if (node.tagName === "KBD") return;
      // A hidden count badge ("Learn 12") is decoration, not the label.
      if (
        node.getAttribute("aria-hidden") === "true" &&
        /^\s*\d+\s*$/.test(node.textContent ?? "")
      )
        return;
      if (node.classList.contains("sr-only")) return;
      out += ` ${visibleText(node)} `;
    }
  });
  return out;
}

const words = (s: string) =>
  s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * WCAG 2.5.3 Label in Name: controls whose spoken name does not contain the
 * words shown on them. A voice-control user says what they see, so those
 * controls cannot be reached by voice.
 */
export function labelInNameViolations(root: Element): string[] {
  const bad: string[] = [];
  root.querySelectorAll("a[href], button").forEach((el) => {
    const shown = words(visibleText(el));
    if (!shown) return;
    const name = words(computeAccessibleName(el));
    if (!name.includes(shown)) bad.push(`"${shown}" is announced as "${name}"`);
  });
  return bad;
}
