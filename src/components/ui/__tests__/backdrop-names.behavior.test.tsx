/**
 * Audit item 15: the dark layer behind a panel is a clickable, focusable
 * `role="button"` that closes the panel, but it had no name, so screen readers
 * announced a bare "button". Every such backdrop must say what pressing it
 * does, and pressing it by that name must close the panel.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CompareResults } from "@/components/ui/CompareResults";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe("panel backdrops have a name", () => {
  it("no clickable full-screen backdrop is left without a name", () => {
    const unnamed: string[] = [];
    for (const file of sourceFiles(join(process.cwd(), "src"))) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/<div\s+role="button"[\s\S]*?\/?>/g)) {
        const tag = match[0];
        if (/\binset-0\b/.test(tag) && !/aria-label/.test(tag))
          unnamed.push(`${file.replace(process.cwd() + "/", "")}`);
      }
    }
    expect(unnamed).toEqual([]);
  });

  it("the comparison backdrop is announced as closing it, and closes it", () => {
    const onClose = vi.fn();
    render(<CompareResults open onClose={onClose} />);
    const backdrop = screen.getByRole("button", { name: "Close comparison" });
    fireEvent.keyDown(backdrop, { key: "Enter" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
