import type { SpecialistResult } from "@/lib/estimation/specialist/types";
import { boqUnit } from "./units";

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * A CSV BOQ Studio's spreadsheet importer reads without mapping: Description,
 * Quantity, Unit, Section, plus the basis so the bill carries its arithmetic.
 * Rates are left blank on purpose: the estimator prices them in the studio
 * from the Material Price Book or a supplier quote.
 */
export function specialistBoqCsv(
  toolName: string,
  result: SpecialistResult,
): string {
  const rows = [["Description", "Quantity", "Unit", "Section", "Basis"]];
  for (const line of result.lines) {
    if (!(line.quantity > 0)) continue;
    rows.push([
      `${line.label} (${toolName})`,
      String(line.quantity),
      boqUnit(line.unit),
      line.category,
      line.basis,
    ]);
  }
  return rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

export function downloadText(
  text: string,
  fileName: string,
  mime = "text/csv",
) {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
