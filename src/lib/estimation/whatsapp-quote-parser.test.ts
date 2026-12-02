import { describe, expect, it } from "vitest";
import {
  parseWhatsAppQuoteText,
  parseQuotedNumber,
  inferMaterialRole,
} from "./whatsapp-quote-parser";

describe("parseQuotedNumber", () => {
  it("parses numbers with currency symbols and commas", () => {
    expect(parseQuotedNumber("₦4,750,000")).toBe(4750000);
    expect(parseQuotedNumber("$1,200")).toBe(1200);
    expect(parseQuotedNumber("N85,000")).toBe(85000);
  });

  it("handles shorthand k and m suffixes", () => {
    expect(parseQuotedNumber("85k")).toBe(85000);
    expect(parseQuotedNumber("1.4m")).toBe(1400000);
    expect(parseQuotedNumber("10.5K")).toBe(10500);
  });
});

describe("inferMaterialRole", () => {
  it("identifies cement, rebar, sand, blocks, paint accurately", () => {
    expect(inferMaterialRole("500 bags Dangote 3x cement").role).toBe(null);
    expect(inferMaterialRole("16mm high yield TMT iron rod").role).toBe(null);
    expect(inferMaterialRole("12mm rebar").role).toBe(null);
    expect(inferMaterialRole("30 tons sharp sand for casting").role).toBe(
      "sand",
    );
    expect(inferMaterialRole("9 inch vibrated hollow blocks").role).toBe(null);
    expect(inferMaterialRole("Dulux emulsion paint 5 drums").role).toBe(
      "interior-paint",
    );
  });
});

describe("parseWhatsAppQuoteText", () => {
  it("extracts WhatsApp messages with timestamps and @ pricing", () => {
    const raw = `
[14:22, 10/12/2026] Engr Musa: Hello Sir, here is the quote for the foundation:
1. Dangote 3X cement 500 bags @ 9,500 = 4,750,000
2. 16mm TMT iron rods 2.5 tons @ 1,420,000 = 3,550,000
3. 20-ton tipper sharp sand 4 trips @ 85k = 340,000
4. 9 inch hollow blocks 1,200 pcs @ 520 = 624,000
`;
    const result = parseWhatsAppQuoteText(raw);

    expect(result.items.length).toBe(4);
    expect(result.detectedCurrency).toBe("NGN");

    const cement = result.items[0];
    expect(cement.description).toContain("Dangote 3X cement");
    expect(cement.quantity).toBe(500);
    expect(cement.quotedRate).toBe(9500);
    expect(cement.lineTotal).toBe(4750000);
    expect(cement.suggestedRole).toBe(null);

    const rebar = result.items[1];
    expect(rebar.quantity).toBe(2.5);
    expect(rebar.quotedRate).toBe(1420000);
    expect(rebar.suggestedRole).toBe(null);

    const sand = result.items[2];
    expect(sand.quantity).toBe(4);
    expect(sand.quotedRate).toBe(85000);
    expect(sand.suggestedRole).toBe("sand");

    const blocks = result.items[3];
    expect(blocks.quantity).toBe(1200);
    expect(blocks.quotedRate).toBe(520);
    expect(blocks.suggestedRole).toBe(null);

    expect(result.totalQuotedAmount).toBe(4750000 + 3550000 + 340000 + 624000);
  });

  it("extracts colon-separated invoice lines", () => {
    const raw = `
500 bags cement: 4,750,000
30 tons sharp sand: 350,000
`;
    const result = parseWhatsAppQuoteText(raw);
    expect(result.items.length).toBe(2);
    expect(result.items[0].suggestedRole).toBe(null);
    expect(result.items[0].lineTotal).toBe(4750000);
    expect(result.items[1].suggestedRole).toBe("sand");
  });
});
