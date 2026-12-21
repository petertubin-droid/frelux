import { describe, expect, it } from "vitest";
import {
  designConcreteCapacity,
  jurisdictionToDesignCode,
  type DesignConcreteCode,
} from "../design-code-concrete";
import {
  asceKz,
  asceVelocityPressure,
  enPeakVelocityPressure,
  GCPI_ENCLOSED,
  roofUplift,
  windwardWallPressure,
  WIND_ZONE_DEFAULTS,
} from "../wind-load";
import {
  aciLevelForSdc,
  ec8CriticalRegions,
  seismicDetailingAci,
  sdcFromInputs,
} from "../seismic-detailing";

describe("design-code-concrete: ACI 318-19", () => {
  it("computes phi.Mn for a 300x550 beam with 1200 mm2, fc'=27.6, fy=420", () => {
    // Hand check: a = 1200*420/(0.85*27.6*300) = 504000/7038 = 71.61 mm
    // Mn = 504000*(500-35.81)/1e6 = 233.6 kN.m; phi.Mn = 210.3 kN.m
    const r = designConcreteCapacity({
      code: "ACI_318",
      b: 300,
      d: 500,
      As: 1200,
      fck: 27.6,
      fy: 420,
    });
    expect(r.blockDepthMm).toBeCloseTo(71.61, 1);
    expect(r.flexuralCapacityKNm).toBeCloseTo(210.3, 0);
    expect(r.capacityFactor).toBe(0.9);
    // Vc = 0.17*sqrt(27.6)*300*500/1000 = 134.2 kN; phi.Vc = 100.7 kN
    expect(r.shearCapacityKN).toBeCloseTo(100.7, 0);
    expect(r.formulaTransparency.length).toBeGreaterThan(0);
  });

  it("flags over-reinforced sections against the phi=0.90 assumption", () => {
    const r = designConcreteCapacity({
      code: "ACI_318",
      b: 200,
      d: 400,
      As: 2500, // huge steel: a = 2500*420/(0.85*27.6*200) = 223 mm > 200
      fck: 27.6,
      fy: 420,
    });
    expect(r.warnings.some((w) => w.includes("over-reinforced"))).toBe(true);
  });
});

describe("design-code-concrete: Eurocode 2", () => {
  it("computes MRd with gamma_c=1.5, gamma_s=1.15", () => {
    // fcd=16.67, fyd=434.78, x=1200*434.78/(0.8*16.67*300)=130.4 mm,
    // z=500-52.2=447.8 mm, MRd=521.7kN*447.8mm=233.6 kN.m
    const r = designConcreteCapacity({
      code: "EUROCODE_2",
      b: 300,
      d: 500,
      As: 1200,
      fck: 25,
      fy: 500,
    });
    expect(r.flexuralCapacityKNm).toBeCloseTo(233.6, 0);
    expect(r.neutralAxisMm).toBeCloseTo(130.4, 0);
    expect(r.formulaTransparency[0]).toContain("1.5");
  });

  it("warns when x/d exceeds the EC2 ductility guidance", () => {
    const r = designConcreteCapacity({
      code: "EUROCODE_2",
      b: 200,
      d: 400,
      As: 2200,
      fck: 25,
      fy: 500,
    });
    // x = 2200*434.78/(0.8*16.67*200) = 718 mm >> d
    expect(r.warnings.some((w) => w.includes("0.45"))).toBe(true);
  });
});

describe("design-code-concrete: IS 456:2000", () => {
  it("computes Mu with the limit-state 0.87/0.36 expressions", () => {
    // xu = 0.87*415*1200/(0.36*25*300) = 433260/2700 = 160.5 mm
    // Mu = 433260*(500-67.4)/1e6 = 187.4 kN.m
    const r = designConcreteCapacity({
      code: "IS_456",
      b: 300,
      d: 500,
      As: 1200,
      fck: 25,
      fy: 415,
    });
    expect(r.neutralAxisMm).toBeCloseTo(160.5, 0);
    expect(r.flexuralCapacityKNm).toBeCloseTo(187.4, 0);
    expect(r.formulaTransparency[2]).toContain("0.48");
  });

  it("flags over-reinforcing beyond xu,max/d for Fe415", () => {
    const r = designConcreteCapacity({
      code: "IS_456",
      b: 200,
      d: 400,
      As: 2000,
      fck: 25,
      fy: 415,
    });
    // xu = 0.87*415*2000/(0.36*25*200) = 741000/1800 = 411.7 mm > 0.48*400
    expect(r.warnings.some((w) => w.includes("over-reinforced"))).toBe(true);
  });
});

describe("design-code-concrete: AS 3600:2018", () => {
  it("computes phi.Muo with the gamma stress block and phi=0.8", () => {
    // fc=32: gamma = 1.25 - 0.85*32/200 = 1.114 -> clamped to 0.85
    // a = 1200*500/(0.85*0.85*32*300) = 600000/6936 = 86.55 mm
    // Muo = 600000*(500-43.3)/1e6 = 274.0 kN.m; phi.Muo = 219.2
    const r = designConcreteCapacity({
      code: "AS_3600",
      b: 300,
      d: 500,
      D: 550,
      As: 1200,
      fck: 32,
      fy: 500,
    });
    // AS 3600:2018 Cl 3.1.4 at f'c 32: alpha2 = 1 - 0.003 x 32 = 0.904, clamped
    // to 0.85, and gamma = 1.05 - 0.007 x 32 = 0.826. Block depth a = 600000 /
    // (0.85 x 32 x 300) = 73.53 mm, ku = 73.53 / (0.826 x 500) = 0.178, so
    // phi.Muo = 0.8 x 600000 x (500 - 36.76) = 222.4 kN.m and the neutral axis
    // sits at a/gamma = 89.0 mm. The module previously divided by gamma as well,
    // giving 86.5 mm and 219.2 kN.m.
    expect(r.blockDepthMm).toBeCloseTo(73.5, 1);
    expect(r.neutralAxisMm).toBeCloseTo(89.0, 1);
    expect(r.flexuralCapacityKNm).toBeCloseTo(222.4, 1);
    expect(r.capacityFactor).toBe(0.8);
  });

  it("takes the AS 3600 stress block factors from the concrete grade", () => {
    // At f'c 50: alpha2 = 1 - 0.15 = 0.85, gamma = 1.05 - 0.35 = 0.70, so a =
    // 600000 / (0.85 x 50 x 300) = 47.06 mm and phi.Muo = 228.7 kN.m. A gamma of
    // 0.85 at this grade, as the module used to hold, is not the code's factor.
    const r = designConcreteCapacity({
      code: "AS_3600",
      b: 300,
      d: 500,
      As: 1200,
      fck: 50,
      fy: 500,
    });
    expect(r.blockDepthMm).toBeCloseTo(47.1, 1);
    expect(r.neutralAxisMm).toBeCloseTo(67.2, 1);
    expect(r.flexuralCapacityKNm).toBeCloseTo(228.7, 1);
  });

  it("holds BS 8110 shear at the Table 3.8 limit of 40 MPa cube strength", () => {
    // vc = (0.79/1.25) x 0.8^(1/3) x (400/400)^(1/4) x (40/25)^(1/3) = 0.686 MPa,
    // Vc = 102.9 kN. Above 40 MPa the table stops, so fcu 50 and fcu 60 must give
    // the same shear capacity as fcu 40 rather than an invented increase.
    const at40 = designConcreteCapacity({
      code: "BS_8110",
      b: 300,
      d: 500,
      As: 1200,
      fck: 40,
      fy: 500,
    });
    const at50 = designConcreteCapacity({
      code: "BS_8110",
      b: 300,
      d: 500,
      As: 1200,
      fck: 50,
      fy: 500,
    });
    const at60 = designConcreteCapacity({
      code: "BS_8110",
      b: 300,
      d: 500,
      As: 1200,
      fck: 60,
      fy: 500,
    });
    expect(at40.shearCapacityKN).toBeCloseTo(102.9, 1);
    expect(at50.shearCapacityKN).toBeCloseTo(at40.shearCapacityKN as number, 6);
    expect(at60.shearCapacityKN).toBeCloseTo(at40.shearCapacityKN as number, 6);
  });

  it("reports shear as intentionally unimplemented (no fabricated beta1)", () => {
    const r = designConcreteCapacity({
      code: "AS_3600",
      b: 300,
      d: 500,
      As: 1200,
      fck: 32,
      fy: 500,
    });
    expect(r.shearCapacityKN).toBeNull();
    expect(r.formulaTransparency.some((f) => f.includes("8.2.7"))).toBe(true);
  });

  it("runs the Cl 9.1.1(b) minimum-steel check when D is supplied", () => {
    const small = designConcreteCapacity({
      code: "AS_3600",
      b: 300,
      d: 500,
      D: 550,
      As: 180, // tiny steel
      fck: 32,
      fy: 500,
    });
    // Mcr = 0.6*sqrt(32)*300*550^2/6/1e6 = 3.397*300*302500/6/1e6 = 51.3 kN.m
    // 1.2*Mcr = 61.6 >> phi.Muo -> warning expected
    expect(small.warnings.some((w) => w.includes("9.1.1(b)"))).toBe(true);
    const ok = designConcreteCapacity({
      code: "AS_3600",
      b: 300,
      d: 500,
      D: 550,
      As: 1200,
      fck: 32,
      fy: 500,
    });
    expect(ok.warnings.some((w) => w.includes("9.1.1(b)"))).toBe(false);
  });

  it("rejects invalid sections on every code", () => {
    for (const code of [
      "ACI_318",
      "EUROCODE_2",
      "IS_456",
      "AS_3600",
    ] as DesignConcreteCode[]) {
      expect(() =>
        designConcreteCapacity({
          code,
          b: -1,
          d: 500,
          As: 1200,
          fck: 25,
          fy: 500,
        }),
      ).toThrow();
    }
  });
});

describe("design-code-concrete: BS 8110-1:1997", () => {
  it("computes Mu with the 0.45fcu/0.9xu block and 0.87fy", () => {
    // fcu=25: xu = 0.87*410*1200/(0.405*25*300) = 427440/3037.5 = 140.8 mm
    // z = 500 - 63.4 = 436.6 mm; Mu = 427440*436.6/1e6 = 186.6 kN.m
    const r = designConcreteCapacity({
      code: "BS_8110",
      b: 300,
      d: 500,
      As: 1200,
      fck: 25, // BS branch treats the input as cube fcu
      fy: 410,
    });
    expect(r.neutralAxisMm).toBeCloseTo(140.8, 0);
    expect(r.flexuralCapacityKNm).toBeCloseTo(186.6, 0);
    expect(r.capacityFactor).toBe(0.87);
    // vc = (0.79/1.25)*(1.0)^(1/3)*(400/400)^(1/4)*(25/25)^(1/3)
    // pct = 100*1200/(300*500) = 0.8 -> 0.632*0.928... = 0.586 MPa
    // Vc = 0.586*300*500/1000 = 87.9 kN
    expect(r.shearCapacityKN).toBeCloseTo(87.9, 0);
    expect(r.formulaTransparency[2]).toContain("Table 3.8");
  });

  it("flags xu/d beyond the BS 8110 singly reinforced limit", () => {
    const r = designConcreteCapacity({
      code: "BS_8110",
      b: 200,
      d: 400,
      As: 2600,
      fck: 25,
      fy: 410,
    });
    // xu = 0.87*410*2600/(0.405*25*200) = 926k/2025 = 457 mm > 0.5*400
    expect(r.warnings.some((w) => w.includes("0.5"))).toBe(true);
  });

  it("maps jurisdiction selector values onto engine codes", () => {
    expect(jurisdictionToDesignCode("ACI_318")).toBe("ACI_318");
    expect(jurisdictionToDesignCode("EUROCODE_2")).toBe("EUROCODE_2");
    expect(jurisdictionToDesignCode("IS_456")).toBe("IS_456");
    expect(jurisdictionToDesignCode("AS_3600")).toBe("AS_3600");
    expect(jurisdictionToDesignCode("BS_8110")).toBe("BS_8110");
    // No silent default: an unmapped jurisdiction gets no capacity verdict
    // rather than BS 8110 applied to a project built under another code.
    expect(jurisdictionToDesignCode("anything-else")).toBeNull();
  });
});

describe("wind-load: ASCE 7-22", () => {
  it("Kz follows the 7-22 power law with the 15 ft (4.572 m) floor", () => {
    // 7-22 Table 26.11-1: C alpha 9.8, zg 2,460 ft = 749.81 m.
    // Exposure C at 10 m: Kz = 2.41*(10/749.81)^(2/9.8) = 0.999
    expect(asceKz("C", 10)).toBeCloseTo(1.0, 2);
    // B at 5 m: 2.41*(5/999.74)^(2/7.5) = 0.587 (7-16's 30 ft plateau gave 0.70)
    expect(asceKz("B", 5)).toBeCloseTo(0.587, 3);
    expect(asceKz("D", 30)).toBeGreaterThan(1.3);
  });

  it("holds Kz at its 15 ft value below 15 ft", () => {
    // 2.41*(4.572/zg)^(2/alpha): B 0.573, C 0.851, D 1.035
    expect(asceKz("B", 3)).toBeCloseTo(0.573, 3);
    expect(asceKz("C", 3)).toBeCloseTo(0.851, 3);
    expect(asceKz("D", 3)).toBeCloseTo(1.035, 3);
    expect(asceKz("C", 3)).toBe(asceKz("C", 4.572));
  });

  it("lets Kz rise between 15 and 30 ft instead of holding the 15 ft value", () => {
    // Regression: Kz was held at the 15 ft value up to 30 ft (9.14 m), so a
    // 6 m eave in exposure C got 0.85 instead of 2.41*(6/749.81)^(2/9.8) = 0.90.
    expect(asceKz("C", 6)).toBeCloseTo(0.9, 2);
  });

  it("computes qz = 0.613 Kz Kzt Ke V² in SI, without Kd (ASCE 7-22 §26.10.2)", () => {
    const r = asceVelocityPressure({ v_ms: 40, exposure: "C", z: 10 });
    // 0.613*0.9985*1*1*1600 = 979.3 N/m². Regression: the 7-16 form kept
    // Kd = 0.85 inside qz and reported 832.5 N/m².
    expect(r.qz_Nm2).toBeCloseTo(979, 0);
    expect(r.kd).toBe(0.85);
    expect(r.formula).toContain("26.10-1");
  });

  it("uplift takes Kd·(GCp − (+GCpi)) and scales by area", () => {
    const r = roofUplift({ qh_Nm2: 980, zone: "corner", area_m2: 2 });
    // Suction outside and +GCpi inside both lift the roof (Eq. 30.3-1):
    // p = 980*0.85*(-2.8 - 0.18) = -2482 N/m²; force = -4965 N. The design
    // pressure is unchanged by moving Kd out of qz.
    // Regression: the engine added +0.18, giving -2182 N/m² (12% low).
    expect(r.netPressure_Nm2).toBeCloseTo(-2482, -1);
    expect(r.force_N).toBeCloseTo(-4965, -1);
    expect(GCPI_ENCLOSED).toBe(0.18);
  });

  it("windward wall pressure uses Kd·(Cp=0.8 + GCpi)", () => {
    // p = qz*0.85*(0.8+0.18) = 0.833*qz
    expect(windwardWallPressure(980)).toBeCloseTo(816, -1);
  });
});

describe("wind-load: EN 1991-1-4", () => {
  it("computes qp(z) = (1+7 Iv)·0.5 rho vm², vm = cr·vb", () => {
    const r = enPeakVelocityPressure({ vb_ms: 25, z: 10 });
    // qb = 0.5*1.25*625 = 390.6 N/m²; Iv = 1/ln(10/0.05) = 1/ln(200) = 0.1887
    // cr = 0.19*ln(200) = 1.0067, vm = 25.167 m/s, 0.5*1.25*vm² = 395.9
    // qp = (1 + 7*0.1887)*395.9 = 2.3212*395.9 = 918.9 N/m²; ce = 2.352
    // (EN 1991-1-4 Figure 4.2 reads ce ≈ 2.35 at 10 m, terrain II)
    expect(r.qb_Nm2).toBeCloseTo(390.6, 0);
    expect(r.iv).toBeCloseTo(0.189, 2);
    expect(r.qp_Nm2).toBeCloseTo(918.9, 0);
    expect(r.ce).toBeCloseTo(2.352, 2);
    expect(r.formula).toContain("EN 1991-1-4");
  });

  it("honours zmin for low reference heights", () => {
    const low = enPeakVelocityPressure({ vb_ms: 25, z: 1 });
    // z < zmin=2 -> at 2 m: Iv = 1/ln(40) = 0.271, cr = 0.19*ln(40) = 0.7009
    // qp = 2.8976*0.625*(0.7009*25)² = 2.8976*191.9 = 556.0 N/m²
    expect(low.qp_Nm2).toBeCloseTo(556, 0);
  });

  it("raises qp with height through the roughness factor cr(z)", () => {
    // Regression: qp was (1+7Iv)*qb without cr², so at 50 m it gave
    // 2.0134*390.6 = 786 N/m², 42% below the standard's value.
    // 50 m: Iv = 1/ln(1000) = 0.1448, cr = 0.19*ln(1000) = 1.3125
    // qp = 2.0134*0.625*(1.3125*25)² = 2.0134*672.9 = 1354.8 N/m²; ce = 3.468
    const r = enPeakVelocityPressure({ vb_ms: 25, z: 50 });
    expect(r.qp_Nm2).toBeCloseTo(1354.8, 0);
    expect(r.ce).toBeCloseTo(3.468, 2);
  });

  it("labels indicative market defaults as engineer-confirmable", () => {
    const ng = WIND_ZONE_DEFAULTS.NG;
    expect(ng.label.toLowerCase()).toContain("indicative");
    for (const m of Object.values(WIND_ZONE_DEFAULTS)) {
      expect(m.label.toLowerCase()).toContain("indicative");
    }
  });

  it("covers every one of the 32 approved markets with an indicative wind default", async () => {
    const { APPROVED_MARKET_CODES } =
      await import("../../international/countries");
    expect(APPROVED_MARKET_CODES.length).toBe(32);
    for (const mkt of APPROVED_MARKET_CODES) {
      expect(WIND_ZONE_DEFAULTS[mkt]).toBeDefined();
      expect(WIND_ZONE_DEFAULTS[mkt].v_ms).toBeGreaterThan(0);
    }
  });
});

describe("seismic-detailing: ACI 318-19 Ch 18", () => {
  it("maps SDC to detailing level", () => {
    expect(aciLevelForSdc("A")).toBe("ordinary");
    expect(aciLevelForSdc("B")).toBe("ordinary");
    expect(aciLevelForSdc("C")).toBe("intermediate");
    expect(aciLevelForSdc("D")).toBe("special");
    expect(aciLevelForSdc("F")).toBe("special");
  });

  it("derives SDC from S_DS and risk category", () => {
    expect(sdcFromInputs({ sds: 0.1 })).toBe("A");
    expect(sdcFromInputs({ sds: 0.2 })).toBe("B");
    expect(sdcFromInputs({ sds: 0.2, riskCategory: 4 })).toBe("C");
    expect(sdcFromInputs({ sds: 0.4 })).toBe("C");
    expect(sdcFromInputs({ sds: 0.55 })).toBe("D");
    // ASCE 7-22 Table 11.6-1: Risk Category III shares the I/II column.
    expect(sdcFromInputs({ sds: 0.2, riskCategory: 3 })).toBe("B");
    expect(sdcFromInputs({ sds: 0.4, riskCategory: 3 })).toBe("C");
    expect(sdcFromInputs({ sds: 0.4, riskCategory: 4 })).toBe("D");
  });

  it("special beam confines 2h even on a short span, and the intermediate column lo includes lu/6", () => {
    const shortSpan = seismicDetailingAci(
      "D",
      { dbLong: 20, dbHoop: 10, h: 500, clearSpan: 3000 },
      null,
    );
    // 2h = 1000 mm; the old span/4 cap gave 750 mm, short of §18.6.4.1.
    expect(shortSpan.beamCriticalLengthMm).toBe(1000);
    const tall = seismicDetailingAci("C", null, {
      dbLong: 25,
      dbHoop: 10,
      hc: 400,
      clearHeight: 4200,
    });
    // lo = max(4200/6 = 700, 400, 450) = 700 mm
    expect(tall.columnCriticalLengthMm).toBe(700);
  });

  it("prescribes special moment frame detailing for SDC D", () => {
    const r = seismicDetailingAci(
      "D",
      { dbLong: 20, dbHoop: 10, h: 500, clearSpan: 5000 },
      { dbLong: 25, dbHoop: 10, hc: 400, clearHeight: 3000 },
    );
    // beam: min(500/4=125, 6*20=120, 152) = 120 mm over min(2h=1000, 5000/4=1250) = 1000
    expect(r.aciLevel).toBe("special");
    expect(r.beamCriticalRegionMm).toBe(120);
    expect(r.beamCriticalLengthMm).toBe(1000);
    // column: min(400/4=100, 6*25=150, 100) = 100 mm
    expect(r.columnCriticalRegionMm).toBe(100);
    expect(r.foundationTies.required).toBe(true);
    expect(r.foundationTies.clause).toContain("12.13.8.5");
  });

  it("prescribes intermediate detailing and SDC C footing ties", () => {
    const r = seismicDetailingAci(
      "C",
      { dbLong: 20, dbHoop: 10, h: 500, clearSpan: 5000 },
      { dbLong: 25, dbHoop: 10, hc: 400, clearHeight: 3000 },
    );
    // beam §18.4.2.4: min(500/4=125, 8*20=160, 24*10=240, 300) = 125 mm
    // over 2h = 1000. Regression: the special-frame 6db gave 120 mm.
    expect(r.aciLevel).toBe("intermediate");
    expect(r.beamCriticalRegionMm).toBe(125);
    expect(r.beamCriticalLengthMm).toBe(1000);
    // column §18.4.3.3: min(8*25=200, 200, 400/2=200) = 200 mm
    expect(r.columnCriticalRegionMm).toBe(200);
    // 32 mm bars: min(256, 200, 250) = 200; the 318-14 limits gave 250.
    const big = seismicDetailingAci("C", null, {
      dbLong: 32,
      dbHoop: 10,
      hc: 500,
      clearHeight: 3000,
    });
    expect(big.columnCriticalRegionMm).toBe(200);
    expect(r.foundationTies.required).toBe(true);
    expect(r.foundationTies.clause).toContain("12.13.8.4");
  });

  it("leaves SDC A/B on ordinary tie rules without mandatory ties", () => {
    const r = seismicDetailingAci(
      "B",
      { dbLong: 20, dbHoop: 10, h: 500, clearSpan: 5000 },
      { dbLong: 25, dbHoop: 10, hc: 400, clearHeight: 3000 },
    );
    // ordinary beam stirrups (Table 9.7.6.2.2): min(d/2 = 500/2, 600) =
    // 250 mm. Regression: the column tie rule gave 320 mm.
    expect(r.beamCriticalRegionMm).toBe(250);
    // column ties §25.7.2.1(b): min(16*25=400, 480, 400) = 400
    expect(r.columnCriticalRegionMm).toBe(400);
    expect(r.foundationTies.required).toBe(false);
  });
});

describe("seismic-detailing: EN 1998-1", () => {
  it("sizes DCM and DCH critical regions from the member depths and the column's clear height", () => {
    const dcm = ec8CriticalRegions("DCM", 500, 400, 3000);
    // beam: lcr = hw = 500; column: max(400, 3000/6 = 500, 450) = 500
    expect(dcm.beamCriticalRegionLengthMm).toBe(500);
    expect(dcm.columnCriticalRegionLengthMm).toBe(500);
    expect(dcm.clause).toContain("5.4.3.1.2(1)");
    const dch = ec8CriticalRegions("DCH", 500, 400, 3000);
    // beam: 1.5hw = 750; column: max(600, 500, 600) = 600
    expect(dch.beamCriticalRegionLengthMm).toBe(750);
    expect(dch.columnCriticalRegionLengthMm).toBe(600);
    expect(dch.clause).toContain("5.5.3.2.2(4)");
  });

  it("treats a squat column (lcl/hc < 3) as critical over its whole height", () => {
    const r = ec8CriticalRegions("DCM", 500, 600, 1500);
    expect(r.columnCriticalRegionLengthMm).toBe(1500);
    expect(r.notes.join(" ")).toContain("5.4.3.2.2(5)P");
  });

  it("reports DCL honestly as strength-only territory", () => {
    const dcl = ec8CriticalRegions("DCL", 500, 400, 3000);
    expect(dcl.beamCriticalRegionLengthMm).toBeNull();
    expect(dcl.notes.join(" ")).toContain("DCL");
  });
});
