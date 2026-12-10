/** Shared fixtures for the admin plan ingestion tests. */
import { sanitizeExtractionResponse } from "@/lib/plan-vision/extraction";

/** What the ai-plan-extraction function returns for a 1 bedroom bungalow drawing. */
export const MODEL_RESPONSE = {
  scale: { source: "written_scale", text: "1:100", confidence: 0.9 },
  nativeUnit: "m",
  rooms: [
    {
      id: "r1", name: "BEDROOM", spaceType: "bedroom", page: 1,
      length: { value: 3600, unit: "mm", source: "dimension_annotation", confidence: 0.95 },
      width: { value: 3600, unit: "mm", source: "dimension_annotation", confidence: 0.95 },
      height: { value: 2900, unit: "mm", source: "dimension_annotation", confidence: 0.9 },
      floor: 1,
      openings: [
        { id: "o1", type: "door", count: 1, width: { value: 900, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, height: { value: 2100, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, confidence: 0.9 },
        { id: "o2", type: "window", count: 1, width: { value: 1200, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, height: { value: 1200, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, confidence: 0.9 },
      ],
      evidence: "BEDROOM 3600 x 3600", confidence: 0.92,
    },
    {
      id: "r2", name: "LIVING ROOM", spaceType: "living_room", page: 1,
      length: { value: 4800, unit: "mm", source: "dimension_annotation", confidence: 0.95 },
      width: { value: 3600, unit: "mm", source: "dimension_annotation", confidence: 0.95 },
      height: { value: 2900, unit: "mm", source: "dimension_annotation", confidence: 0.9 },
      floor: 1,
      openings: [
        { id: "o3", type: "door", count: 1, width: { value: 1200, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, height: { value: 2100, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, confidence: 0.9 },
        { id: "o4", type: "window", count: 2, width: { value: 1200, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, height: { value: 1200, unit: "mm", source: "dimension_annotation", confidence: 0.9 }, confidence: 0.9 },
      ],
      evidence: "LIVING ROOM 4800 x 3600", confidence: 0.9,
    },
    {
      id: "r3", name: "KITCHEN", spaceType: "kitchen", page: 1,
      length: { value: 3000, unit: "mm", source: "dimension_annotation", confidence: 0.9 },
      width: { value: 2400, unit: "mm", source: "dimension_annotation", confidence: 0.9 },
      height: { value: 2900, unit: "mm", source: "dimension_annotation", confidence: 0.9 },
      floor: 1, openings: [], evidence: "KITCHEN 3000 x 2400", confidence: 0.88,
    },
    {
      // The drawing gave no width: it must stay unknown, never guessed.
      id: "r4", name: "TOILET", spaceType: "toilet", page: 1,
      length: { value: 1800, unit: "mm", source: "dimension_annotation", confidence: 0.8 },
      width: null,
      height: null,
      floor: 1, openings: [], evidence: "TOILET", confidence: 0.5,
    },
  ],
  roof: { roofType: "hip", page: 1, pitchDegrees: null, overhang: null, ridgeLength: null, planeCount: 4, hipsCount: 4, valleysCount: 0, evidence: "hip outline", confidence: 0.8 },
  buildingFacts: [],
  notes: ["Title block: 1 bedroom bungalow"],
  warnings: ["Toilet width not annotated"],
};

export function extractionFixture() {
  return sanitizeExtractionResponse(MODEL_RESPONSE, {
    documentId: "doc-1",
    documentKind: "floor_plan",
    extractionId: "ext-1",
    now: "2026-12-10T12:00:00Z",
  });
}

