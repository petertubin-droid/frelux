/**
 * The reader's behaviour, with the engine mocked at its boundary.
 *
 * The engine itself is tested elsewhere; this pins the screen: the button does
 * nothing without a file, a read shows the rooms it found and what it could not
 * pair, a failed read says why instead of showing an empty plan, and accepting
 * hands the board on exactly once.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const readDrawing = vi.fn();
const createTesseractRecognizer = vi.fn(() => ({ recognise: vi.fn() }));

vi.mock("@/lib/plans/ocr", () => ({
  readDrawing: (...args: unknown[]) => readDrawing(...args),
  createTesseractRecognizer: () => createTesseractRecognizer(),
  describeDrafts: (rooms: Array<{ name: string; widthM: number; lengthM: number; confidence: number }>) =>
    rooms.map(
      (room) =>
        `${room.name}: ${room.widthM.toFixed(2)} × ${room.lengthM.toFixed(2)} m (${Math.round(room.confidence)}% confidence)`,
    ),
}));

import OcrDrawingReader from "./OcrDrawingReader";

const result = {
  page: { words: [], widthPx: 100, heightPx: 100, confidence: 88 },
  interpretation: {
    rooms: [
      { name: "Bedroom", spaceType: "bedroom", widthM: 3.6, lengthM: 4.2, confidence: 88, raw: "BEDROOM 3600 x 4200" },
    ],
    unresolvedLabels: ["MASTER BEDROOM"],
    unnamedDimensions: [],
    rejectedText: [],
    unsizedOpenings: [],
    confidence: 88,
  },
  build: {
    document: {
      id: "preset-ocr-1",
      name: "Read plan",
      description: "",
      typeKey: null,
      storeys: 1,
      rooms: [],
    },
    enlarged: [],
    capped: [],
    floorAreaM2: 15.12,
  },
  review: {
    confidence: 88,
    roomsFound: 1,
    unresolvedLabels: ["MASTER BEDROOM"],
    unnamedDimensions: [],
    rejectedText: [],
    enlarged: [],
    capped: [],
  },
};

const chooseFile = () => {
  const input = screen.getByLabelText(/Choose a photograph of a drawing/i);
  const file = new File(["x"], "plan.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
};

describe("OcrDrawingReader", () => {
  beforeEach(() => {
    readDrawing.mockReset();
    createTesseractRecognizer.mockClear();
  });

  it("cannot read before a file is chosen", () => {
    render(<OcrDrawingReader onUse={vi.fn()} />);
    const button = screen.getByRole("button", { name: /Read the drawing/i });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(readDrawing).not.toHaveBeenCalled();
  });

  it("shows the rooms it read, and what it could not pair", async () => {
    readDrawing.mockResolvedValue(result);
    render(<OcrDrawingReader onUse={vi.fn()} />);
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: /Read the drawing/i }));

    await waitFor(() => expect(screen.getByText(/Read 1 room/i)).toBeTruthy());
    expect(screen.getByText(/Bedroom: 3.60 × 4.20 m/)).toBeTruthy();
    expect(screen.getByText(/Named but not sized/i)).toBeTruthy();
    expect(screen.getByText(/MASTER BEDROOM/)).toBeTruthy();
    expect(createTesseractRecognizer).toHaveBeenCalledTimes(1);
  });

  it("hands the board on when accepted", async () => {
    readDrawing.mockResolvedValue(result);
    const onUse = vi.fn();
    render(<OcrDrawingReader onUse={onUse} useLabel="Open in Plan Studio" />);
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: /Read the drawing/i }));
    await waitFor(() => expect(screen.getByText(/Read 1 room/i)).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Open in Plan Studio/i }));
    expect(onUse).toHaveBeenCalledTimes(1);
    expect(onUse.mock.calls[0][0]).toEqual(result.build.document);
  });

  it("says why a read failed instead of showing an empty plan", async () => {
    readDrawing.mockRejectedValue(new Error("worker crashed"));
    render(<OcrDrawingReader onUse={vi.fn()} />);
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: /Read the drawing/i }));
    await waitFor(() =>
      expect(screen.getByText(/Could not read the drawing: worker crashed/)).toBeTruthy(),
    );
    expect(screen.queryByText(/Read 0 rooms/i)).toBeNull();
  });

  it("refuses to accept a drawing with no rooms", async () => {
    readDrawing.mockResolvedValue({
      ...result,
      review: { ...result.review, roomsFound: 0 },
      interpretation: { ...result.interpretation, rooms: [] },
    });
    render(<OcrDrawingReader onUse={vi.fn()} />);
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: /Read the drawing/i }));
    await waitFor(() =>
      expect(screen.getByText(/No room sizes were read/i)).toBeTruthy(),
    );
    const use = screen.getByRole("button", { name: /Use this plan/i }) as HTMLButtonElement;
    expect(use.disabled).toBe(true);
  });
});
