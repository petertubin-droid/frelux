/**
 * Plan Studio panels as a French visitor sees them, with the real French
 * dictionary standing in for the translator: names, buttons and the words
 * around them are French, and the room names the visitor typed are kept.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const fr = JSON.parse(
  readFileSync(join(__dirname, "../../../lib/i18n/locales/fr.json"), "utf8"),
) as Record<string, string>;
const t = (key: string) => fr[key] ?? key;
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t, language: "fr" }),
}));

import { BoardSelectionBar } from "../studio/BoardSelectionBar";
import { RoomListSection } from "../studio/RoomListSection";
import { describeBoardSelection } from "@/lib/plans/board-selection";
import {
  addOpening,
  addRoom,
  emptyPreset,
  roomOpenings,
} from "@/lib/plans/preset-document";
import { roomWallsOnFloor } from "@/lib/plans/room-walls";
import { addWall } from "@/lib/plans/partition-walls";

const view = { viewport: "desktop" } as never;

describe("Plan Studio in French", () => {
  it("the chosen-wall bar names a hand-drawn wall in French", () => {
    let doc = emptyPreset("Test");
    doc = addRoom(doc, { id: "a", name: "Salon", x: 0, y: 0, w: 4, h: 3 });
    doc = addWall(doc, { x: 0, y: 5 }, { x: 6, y: 5 });
    const selection = describeBoardSelection(
      doc,
      0,
      {
        roomId: null,
        openingId: null,
        roomWallKey: null,
        wallId: doc.partitions![0].id,
        roomWalls: [],
      },
      t,
    )!;
    const onDelete = vi.fn();
    render(
      <BoardSelectionBar
        selection={selection}
        length="6,00 m"
        onEdit={() => {}}
        onDelete={onDelete}
        onClear={() => {}}
      />,
    );
    expect(
      screen.getByRole("region", { name: "Sélection : Mur, tracé à la main" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Modifier Mur, tracé à la main" }).textContent).toBe("Modifier");
    fireEvent.click(
      screen.getByRole("button", { name: "Supprimer Mur, tracé à la main" }),
    );
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Effacer la sélection" })).toBeTruthy();
  });

  it("an outer wall reads its side in French, and the nudge buttons too", () => {
    const selection = {
      kind: "outerWall" as const,
      title: t("Outer wall"),
      where: t("{side} side").replace("{side}", t("north")),
      lengthM: 4,
      group: null,
      deletable: false,
      outward: -1 as const,
    };
    const onNudge = vi.fn();
    render(
      <BoardSelectionBar
        selection={selection}
        length="4,00 m"
        onEdit={() => {}}
        onClear={() => {}}
        onNudge={onNudge}
        step="0,10 m"
      />,
    );
    const out = screen.getByRole("button", {
      name: "Déplacer Mur extérieur, côté nord vers l'extérieur de 0,10 m",
    });
    expect(out.textContent).toBe("Extérieur");
    fireEvent.click(out);
    expect(onNudge).toHaveBeenCalledWith("out");
  });

  it("a window's place and a shared wall are French, room names the visitor's own", () => {
    let doc = emptyPreset("Test");
    doc = addRoom(doc, { id: "a", name: "Cuisine", x: 0, y: 0, w: 3, h: 3 });
    doc = addRoom(doc, { id: "b", name: "Salon", x: 3, y: 0, w: 3, h: 3 });
    doc = addOpening(doc, "a", {
      id: "w1",
      category: "window",
      wall: "north",
      offsetMm: 500,
      widthMm: 1200,
      heightMm: 1200,
      quantity: 1,
    } as never);
    const windowId = roomOpenings(doc.rooms[0]).find(
      (o) => o.category === "window",
    )!.id;
    const roomWalls = roomWallsOnFloor(doc, 0);
    const none = {
      roomId: null,
      openingId: null,
      roomWallKey: null,
      wallId: null,
      roomWalls,
    };
    expect(
      describeBoardSelection(doc, 0, { ...none, roomId: "a", openingId: windowId }, t),
    ).toMatchObject({ title: "Fenêtre", where: "Mur nord de Cuisine" });
    expect(
      describeBoardSelection(doc, 0, { ...none, roomWallKey: roomWalls[0].key }, t),
    ).toMatchObject({ title: "Mur entre Cuisine et Salon" });
    // Without a translator it stays the English the other suites expect.
    expect(
      describeBoardSelection(doc, 0, { ...none, roomId: "a", openingId: windowId }),
    ).toMatchObject({ title: "Window", where: "north wall of Cuisine" });
  });

  it("the room list is French on one floor and on several", () => {
    const props = {
      addRoomAndSelect: vi.fn(),
      boardView: view,
      floor: 1,
      floors: 2,
      roomsOnBoard: [],
      selectedId: null,
      setSelectedId: vi.fn(),
      setSelectedOpeningId: vi.fn(),
    };
    const { rerender } = render(<RoomListSection {...props} />);
    expect(screen.getByRole("heading", { name: "Pièces" })).toBeTruthy();
    expect(screen.getByText(/^Aucune pièce au niveau 2 pour l'instant\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Ajouter/ }));
    expect(props.addRoomAndSelect).toHaveBeenCalledTimes(1);
    rerender(
      <RoomListSection
        {...props}
        floors={1}
        floor={0}
        roomsOnBoard={[
          { id: "a", name: " ", x: 0, y: 0, w: 4, h: 3 } as never,
        ]}
      />,
    );
    expect(screen.getByRole("list", { name: "Pièces de ce plan" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Pièce sans nom/ })).toBeTruthy();
  });
});
