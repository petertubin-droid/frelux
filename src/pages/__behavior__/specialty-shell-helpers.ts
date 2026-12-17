/**
 * Helpers for behavioural tests of pages built on SpecialtyCalculatorShell:
 * type into a labelled field, press Calculate materials, read a bill line.
 */
import { fireEvent, screen } from "@testing-library/react";

export const typeInto = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

export const pick = typeInto;

export const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Calculate materials$/ }));

export const chooseUnit = (name: "Metres" | "Feet") =>
  fireEvent.click(screen.getAllByRole("button", { name })[0]);

/** Quantity printed in the bill row whose label matches, or null if missing. */
export function billQty(label: string | RegExp): number | null {
  const rows = Array.from(document.querySelectorAll("tbody tr"));
  const row = rows.find((r) => {
    const name = r.querySelector("td span.font-medium")?.textContent ?? "";
    return typeof label === "string" ? name === label : label.test(name);
  });
  if (!row) throw new Error(`no bill row ${label}`);
  const text = row.querySelectorAll("td")[1]?.textContent ?? "";
  const m = text.match(/[\d,]+(?:\.\d+)?/);
  return m ? Number(m[0].replace(/,/g, "")) : null;
}

export const hasBillRow = (label: string | RegExp) =>
  Array.from(document.querySelectorAll("tbody tr td span.font-medium")).some(
    (s) =>
      typeof label === "string"
        ? s.textContent === label
        : label.test(s.textContent ?? ""),
  );

export const pageText = () => document.body.textContent ?? "";
