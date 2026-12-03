/**
 * FRELUX AI Foundation, Takeoff & Specialist Engine Registrations
 *
 * Wraps authoritative deterministic calculation engines for AI orchestration:
 * - carpentry_frame: Timber framing, stud, plate, nogging and sheathing takeoff
 * - roof_framing: Rafter, hip, valley, ridge and board-foot schedule
 * - stormwater_soakaway: Rational method runoff, Manning pipe, BRE 365 soakaway
 * - joinery_metalwork: Fabricated cabinetry, wardrobes, railings, burglary proof
 */

import { registerEngine, quantityLine } from "./engines-registry";
import { engineOk, engineFail } from "./engine-result";
import {
  calculateCarpentryFrame,
  priceFrameRoles,
  type CarpentryFrameInput,
  type FrameRole,
} from "@/lib/estimation/carpentry-frame-engine";
import {
  calculateRoofFraming,
  priceRoofFraming,
  type RoofFramingInput,
  type RoofMemberSection,
} from "@/lib/estimation/advanced-takeoff-engine";
import { calculateStormwater } from "@/lib/estimation/specialist/stormwater-engine";
import { calculateJoineryMetalwork } from "@/lib/estimation/joinery-metalwork-engine";

const DEFAULT_SECTIONS: RoofFramingInput["sections"] = {
  common: { widthIn: 1.5, depthIn: 3.5 },
  jack: { widthIn: 1.5, depthIn: 3.5 },
  hip: { widthIn: 1.5, depthIn: 5.5 },
  ridge: { widthIn: 1.5, depthIn: 7.25 },
};

export function registerTakeoffEngines(): void {
  // ── Timber Frame & Carpentry Takeoff
  registerEngine({
    id: "carpentry_frame",
    domain: "structure",
    title: "Timber Frame & Carpentry Takeoff",
    authoritative: true,
    creditedAs: "Calculated by the authoritative FRELUX timber frame engine",
    async run(rawInput) {
      try {
        const input = (rawInput ?? {}) as Partial<CarpentryFrameInput> & {
          rates?: Partial<Record<FrameRole, number>>;
          currency?: string;
        };
        const outcome = calculateCarpentryFrame({
          marketCode: input.marketCode ?? "NG",
          walls: input.walls ?? [],
          studSpacingMm: input.studSpacingMm ?? 400,
          studWidthMm: input.studWidthMm ?? 38,
          studDepthMm: input.studDepthMm ?? 89,
          plateCount: input.plateCount ?? 3,
          noggingSpacingMm: input.noggingSpacingMm ?? 1350,
          sheathing: input.sheathing ?? "osb",
          sheathingThicknessMm: input.sheathingThicknessMm ?? 11,
          wastePercent: input.wastePercent ?? 10,
        });

        if (!outcome.ok || !outcome.data) {
          return engineFail(
            "carpentry_frame",
            outcome.errors.length
              ? outcome.errors.join("; ")
              : "Carpentry frame calculation failed",
          );
        }

        const totals = outcome.data.totals;
        const quantities = [
          quantityLine("Studs", totals.studs, "units"),
          quantityLine("Stud timber length", totals.studLengthM, "m"),
          quantityLine("Plates timber length", totals.plateLengthM, "m"),
          quantityLine("Noggings timber length", totals.noggingLengthM, "m"),
          quantityLine("Lintels", totals.lintels, "units"),
          quantityLine("Sheathing area", totals.sheathingM2, "m²"),
          quantityLine("Sheathing sheets", totals.sheathingSheets, "sheets"),
          quantityLine("Fixings", totals.fixingsKg, "kg"),
        ];

        let costs = null;
        if (input.rates && Object.keys(input.rates).length > 0) {
          const priced = priceFrameRoles(
            outcome.data,
            input.rates,
            input.currency ?? "NGN",
          );
          if (priced.total > 0) {
            costs = {
              total: priced.total,
              currency: input.currency ?? "NGN",
              lines: priced.lines
                .filter((line) => line.amount !== null && line.amount > 0)
                .map((line) => ({
                  label: `${line.role} (${line.quantity} ${line.unit})`,
                  amount: line.amount as number,
                })),
              regionalDataAvailable: true,
            };
          }
        }

        return engineOk("carpentry_frame", quantities, costs, outcome.data);
      } catch (err) {
        return engineFail(
          "carpentry_frame",
          err instanceof Error
            ? err.message
            : "Failed to calculate timber frame",
        );
      }
    },
  });

  // ── Roof Framing Timber Schedule
  registerEngine({
    id: "roof_framing",
    domain: "roofing",
    title: "Roof Framing Timber Schedule",
    authoritative: true,
    creditedAs: "Calculated by the authoritative FRELUX roof framing engine",
    async run(rawInput) {
      try {
        const input = (rawInput ?? {}) as Partial<RoofFramingInput> & {
          timberRatePerM?: number;
          currency?: string;
        };
        const pitchRisePer12 = input.pitchRisePer12 ?? 7; // ~30 degrees
        const outcome = calculateRoofFraming({
          lengthM: input.lengthM ?? 10,
          widthM: input.widthM ?? 8,
          pitchRisePer12,
          overhangM: input.overhangM ?? 0.5,
          spacingM: input.spacingM ?? 0.6,
          roofType: input.roofType ?? "hip",
          sections: {
            common: input.sections?.common ?? DEFAULT_SECTIONS.common,
            jack: input.sections?.jack ?? DEFAULT_SECTIONS.jack,
            hip: input.sections?.hip ?? DEFAULT_SECTIONS.hip,
            ridge: input.sections?.ridge ?? DEFAULT_SECTIONS.ridge,
          },
          additionalMembers: input.additionalMembers,
        });

        if (!outcome.ok || !outcome.data) {
          return engineFail(
            "roof_framing",
            outcome.errors.length
              ? outcome.errors.join("; ")
              : "Roof framing calculation failed",
          );
        }

        const data = outcome.data;
        const quantities = [
          ...data.groups.map((g) =>
            quantityLine(
              `${g.label} (${g.count} pcs, ${g.lengthM}m)`,
              g.boardFeet * 0.002359737,
              "m³",
            ),
          ),
          quantityLine("Total timber volume", data.totalVolumeM3, "m³"),
          quantityLine("Board feet", data.totalBoardFeet, "bd ft"),
        ];

        let costs = null;
        if (
          typeof input.timberRatePerM === "number" &&
          input.timberRatePerM > 0
        ) {
          const priced = priceRoofFraming(
            data,
            input.timberRatePerM,
            { widthMm: 38, depthMm: 89 },
            input.currency ?? "NGN",
          );
          if (priced.amount !== null && priced.amount > 0) {
            costs = {
              total: priced.amount,
              currency: priced.currency,
              lines: [{ label: priced.basis, amount: priced.amount }],
              regionalDataAvailable: true,
            };
          }
        }

        return engineOk("roof_framing", quantities, costs, data);
      } catch (err) {
        return engineFail(
          "roof_framing",
          err instanceof Error
            ? err.message
            : "Failed to calculate roof framing",
        );
      }
    },
  });

  // ── Stormwater & Soakaway Calculator
  registerEngine({
    id: "stormwater_soakaway",
    domain: "drainage",
    title: "Stormwater Drainage & Soakaway Sizing",
    authoritative: true,
    creditedAs: "Calculated by the authoritative FRELUX stormwater engine",
    async run(rawInput) {
      try {
        const input = (rawInput ?? {}) as Parameters<
          typeof calculateStormwater
        >[0];
        const result = calculateStormwater(input);
        const quantities = [
          quantityLine("Design flow", result.designFlowLs, "L/s"),
          quantityLine("Required pipe bore", result.boreMm, "mm"),
          quantityLine("Pipe capacity", result.capacityLs, "L/s"),
          ...(result.soakawaySideM != null
            ? [quantityLine("Soakaway side length", result.soakawaySideM, "m")]
            : []),
          ...result.lines.map((line) =>
            quantityLine(line.label, line.quantity, line.unit),
          ),
        ];

        return engineOk("stormwater_soakaway", quantities, null, result);
      } catch (err) {
        return engineFail(
          "stormwater_soakaway",
          err instanceof Error ? err.message : "Failed to calculate stormwater",
        );
      }
    },
  });

  // ── Joinery, Glass & Metalwork Takeoff
  registerEngine({
    id: "joinery_metalwork",
    domain: "finishing",
    title: "Joinery, Glass & Metalwork Estimator",
    authoritative: true,
    creditedAs:
      "Calculated by the authoritative FRELUX joinery and metalwork engine",
    async run(rawInput) {
      try {
        const input = (rawInput ?? {}) as Parameters<
          typeof calculateJoineryMetalwork
        >[0] & {
          currency?: string;
        };
        const result = calculateJoineryMetalwork(input);
        const quantities = result.lines.map((line) =>
          quantityLine(line.label, line.quantity, line.unit),
        );

        let costs = null;
        if (result.total !== null && result.total > 0) {
          costs = {
            total: result.total,
            currency: input.currency ?? "NGN",
            lines: result.lines
              .filter((line) => line.amount !== null && line.amount > 0)
              .map((line) => ({
                label: line.label,
                amount: line.amount as number,
              })),
            regionalDataAvailable: true,
          };
        }

        return engineOk("joinery_metalwork", quantities, costs, result);
      } catch (err) {
        return engineFail(
          "joinery_metalwork",
          err instanceof Error
            ? err.message
            : "Failed to calculate joinery and metalwork",
        );
      }
    },
  });
}
