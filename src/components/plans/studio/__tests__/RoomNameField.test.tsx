import { describe, expect, it } from "vitest";
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RoomNameField } from "../SelectedRoomSection";

function Harness() {
  const [rooms, setRooms] = useState({ a: "Kitchen", b: "Bedroom" });
  const [history, setHistory] = useState<Array<typeof rooms>>([]);
  const [id, setId] = useState<"a" | "b">("a");
  return (
    <div>
      <RoomNameField
        roomId={id}
        name={rooms[id]}
        onRename={(name) => {
          setHistory((h) => [...h, rooms]);
          setRooms((r) => ({ ...r, [id]: name }));
        }}
      />
      <p data-testid="saved">{rooms[id]}</p>
      <button onClick={() => setId(id === "a" ? "b" : "a")}>switch</button>
      <button
        onClick={() => {
          const last = history[history.length - 1];
          if (last) {
            setRooms(last);
            setHistory((h) => h.slice(0, -1));
          }
        }}
      >
        undo
      </button>
    </div>
  );
}

describe("RoomNameField", () => {
  it("shows each letter and saves the rename", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const box = screen.getByRole("textbox", { name: "Room name" });
    await user.clear(box);
    await user.type(box, "Pantry");
    expect(box).toHaveValue("Pantry");
    expect(screen.getByTestId("saved")).toHaveTextContent("Pantry");
  });

  it("follows undo and switching rooms", async () => {
    render(<Harness />);
    const box = screen.getByRole("textbox", { name: "Room name" });
    fireEvent.change(box, { target: { value: "Kitchen 2" } });
    expect(box).toHaveValue("Kitchen 2");
    await act(async () => fireEvent.click(screen.getByText("undo")));
    expect(box).toHaveValue("Kitchen");
    await act(async () => fireEvent.click(screen.getByText("switch")));
    expect(box).toHaveValue("Bedroom");
  });
});
