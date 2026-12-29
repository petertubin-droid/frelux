import { beforeEach, describe, expect, it } from "vitest";
import {
  getStoredUnitSystem,
  setStoredUnitSystem,
} from "@/lib/international/units-display";
import { LENGTH_UNIT_STORAGE_KEY } from "@/lib/international/market-context";

describe("the measuring system follows the visitor's market until they choose", () => {
  beforeEach(() => localStorage.clear());

  it("is metric with nothing saved (the Nigerian default)", () => {
    expect(getStoredUnitSystem()).toBe("metric");
  });

  it("is feet and inches for a market saved in feet, as a US visit is seeded", () => {
    localStorage.setItem(LENGTH_UNIT_STORAGE_KEY, "feet");
    expect(getStoredUnitSystem()).toBe("imperial");
  });

  it("stays metric for a market saved in metres", () => {
    localStorage.setItem(LENGTH_UNIT_STORAGE_KEY, "meters");
    expect(getStoredUnitSystem()).toBe("metric");
  });

  it("lets the visitor's own choice win over the market, both ways", () => {
    localStorage.setItem(LENGTH_UNIT_STORAGE_KEY, "feet");
    setStoredUnitSystem("metric");
    expect(getStoredUnitSystem()).toBe("metric");
    localStorage.setItem(LENGTH_UNIT_STORAGE_KEY, "meters");
    setStoredUnitSystem("imperial");
    expect(getStoredUnitSystem()).toBe("imperial");
  });

  it("ignores a stored value it does not know", () => {
    localStorage.setItem("frelux_unit_system", "cubits");
    localStorage.setItem(LENGTH_UNIT_STORAGE_KEY, "furlongs");
    expect(getStoredUnitSystem()).toBe("metric");
  });
});
