import { beforeEach, describe, expect, it } from "vitest";
import {
  SELECTED_PLAN_STORAGE_KEY,
  parseSelectedPlan,
  readSelectedPlan,
  rememberSelectedPlan,
} from "../selected-plan-store";

describe("selected plan store", () => {
  beforeEach(() => window.localStorage.clear());

  it("round-trips a plan identity", () => {
    rememberSelectedPlan({
      planId: "2br-bungalow-standard-a",
      typeKey: "2br-bungalow",
      label: "Standard 2 bedroom bungalow",
    });
    expect(readSelectedPlan()).toEqual({
      planId: "2br-bungalow-standard-a",
      typeKey: "2br-bungalow",
      label: "Standard 2 bedroom bungalow",
    });
  });

  it("discards a hand-edited or partial value instead of trusting it", () => {
    expect(parseSelectedPlan("not json")).toBeNull();
    expect(parseSelectedPlan(JSON.stringify({ planId: "x" }))).toBeNull();
    expect(
      parseSelectedPlan(JSON.stringify({ planId: "", typeKey: "t", label: "l" })),
    ).toBeNull();
  });

  it("clears the identity when the building is cleared", () => {
    rememberSelectedPlan({ planId: "p", typeKey: "t", label: "L" });
    rememberSelectedPlan(null);
    expect(window.localStorage.getItem(SELECTED_PLAN_STORAGE_KEY)).toBeNull();
  });
});
