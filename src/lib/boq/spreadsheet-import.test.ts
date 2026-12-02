import { describe, it, expect } from "vitest";
import { parseSpreadsheetBoq, normalizeUnit } from "./spreadsheet-import";
import { zipSync } from "fflate";

describe("Spreadsheet BOQ Importer", () => {
  it("normalizes various colloquial unit strings correctly", () => {
    expect(normalizeUnit("m2")).toBe("m2");
    expect(normalizeUnit("sqm")).toBe("m2");
    expect(normalizeUnit("m3")).toBe("m3");
    expect(normalizeUnit("CUM")).toBe("m3");
    expect(normalizeUnit("bags")).toBe("bags");
    expect(normalizeUnit("nos")).toBe("nr");
    expect(normalizeUnit("pcs")).toBe("nr");
    expect(normalizeUnit("trips")).toBe("trips");
    expect(normalizeUnit(null)).toBe("item");
  });

  it("parses CSV text with headers, quotes, and rates", () => {
    const csv = `Item,Description,Qty,Unit,Rate
1,"Excavate foundation trench in normal soil",45.5,m3,3500
2,"225mm hollow sandcrete blockwork in cement mortar",280,m2,7200
3,"12mm high tensile TMT steel reinforcement bars",1850,kg,1450`;

    const res = parseSpreadsheetBoq(csv, "sample_boq.csv");
    expect(res.validLines.length).toBe(3);
    expect(res.format).toBe("csv");

    const line1 = res.validLines[0];
    expect(line1.description).toBe("Excavate foundation trench in normal soil");
    expect(line1.quantity).toBe(45.5);
    expect(line1.unit).toBe("m3");
    expect(line1.material_rate).toBe(3500);
    expect(line1.section.code).toBe("03"); // Earthwork / Excavation

    const line2 = res.validLines[1];
    expect(line2.description).toBe(
      "225mm hollow sandcrete blockwork in cement mortar",
    );
    expect(line2.quantity).toBe(280);
    expect(line2.unit).toBe("m2");
    expect(line2.material_rate).toBe(7200);
    expect(line2.section.code).toBe("07"); // Blockwork

    const line3 = res.validLines[2];
    expect(line3.quantity).toBe(1850);
    expect(line3.unit).toBe("kg");
    expect(line3.material_rate).toBe(1450);
    expect(line3.section.code).toBe("06"); // Reinforcement
  });

  it("handles semicolon-separated CSV and section heading rows", () => {
    const csv = `Description;Quantity;Unit;Price
SUBSTRUCTURE WORKS;;;
Excavation to reduce levels;120;m3;2500
Blinding concrete Grade 15;14.5;m3;48000`;

    const res = parseSpreadsheetBoq(csv, "takeoff.csv");
    expect(res.validLines.length).toBe(2);
    expect(res.validLines[0].description).toBe("Excavation to reduce levels");
    expect(res.validLines[0].quantity).toBe(120);
    expect(res.validLines[0].unit).toBe("m3");
    expect(res.validLines[1].description).toBe("Blinding concrete Grade 15");
    expect(res.validLines[1].quantity).toBe(14.5);
    expect(res.validLines[1].section.code).toBe("05"); // Concrete Works
  });

  it("parses binary XLSX files created with openxml format", () => {
    // Construct a minimal valid xlsx zip with fflate
    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1">
      <c r="A1" t="s"><v>0</v></c>
      <c r="B1" t="s"><v>1</v></c>
      <c r="C1" t="s"><v>2</v></c>
      <c r="D1" t="s"><v>3</v></c>
    </row>
    <row r="2">
      <c r="A2" t="inlineStr"><is><t>Ready-mix concrete Grade 25</t></is></c>
      <c r="B2"><v>32.5</v></c>
      <c r="C2" t="inlineStr"><is><t>m3</t></is></c>
      <c r="D2"><v>95000</v></c>
    </row>
  </sheetData>
</worksheet>`;

    const sstXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="4" uniqueCount="4">
  <si><t>Item Description</t></si>
  <si><t>Quantity</t></si>
  <si><t>Unit</t></si>
  <si><t>Rate</t></si>
</sst>`;

    const zipFiles: Record<string, Uint8Array> = {
      "xl/worksheets/sheet1.xml": new TextEncoder().encode(sheetXml),
      "xl/sharedStrings.xml": new TextEncoder().encode(sstXml),
    };

    const zipBuffer = zipSync(zipFiles);
    const res = parseSpreadsheetBoq(zipBuffer, "project_boq.xlsx");

    expect(res.format).toBe("xlsx");
    expect(res.validLines.length).toBe(1);
    expect(res.validLines[0].description).toBe("Ready-mix concrete Grade 25");
    expect(res.validLines[0].quantity).toBe(32.5);
    expect(res.validLines[0].unit).toBe("m3");
    expect(res.validLines[0].material_rate).toBe(95000);
    expect(res.validLines[0].section.code).toBe("05");
  });
});
