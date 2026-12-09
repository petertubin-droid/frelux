/**
 * DraftNumberField: a plan dimension a visitor can actually type into.
 *
 * The plan fields used to be `type="number"` inputs bound to the stored value
 * and committed on every keystroke. That failed three ways. Clearing the box
 * parsed as 0 and stored it (a ceiling of 0 m, a door 0 mm wide), or snapped a
 * room straight to its minimum. Typing "4" on the way to "4.5" in a field with
 * a 1.5 m floor was clamped to 1.5 before the second key arrived. And a size
 * typed in feet was snapped to the metric grid and painted back as 11.98 under
 * the cursor.
 *
 * This keeps a draft while the field has focus. A number inside [min, max]
 * commits as it is typed, so the drawing keeps up; anything else (empty,
 * half-typed, out of range) waits. On blur or Enter an out-of-range number is
 * brought to the nearest limit and an empty box returns to the stored value.
 * Escape abandons the edit.
 */
import { useEffect, useRef, useState } from "react";
import { parseDraftNumber, settleDraftNumber } from "@/lib/plans/draft-number";

export interface DraftNumberFieldProps {
  /** The stored value, in the unit the field shows. */
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  /** Decimals shown when the field is not being edited. */
  decimals?: number;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  className?: string;
  disabled?: boolean;
}

const show = (value: number, decimals: number) =>
  Number.isFinite(value)
    ? String(Math.round(value * 10 ** decimals) / 10 ** decimals)
    : "";

export function DraftNumberField({
  value,
  onCommit,
  min,
  max,
  decimals = 2,
  id,
  className,
  disabled,
  ...aria
}: DraftNumberFieldProps) {
  const [draft, setDraft] = useState(() => show(value, decimals));
  const editing = useRef(false);
  const abandoned = useRef(false);
  const atFocus = useRef(value);

  // Follow the stored value (undo, a drag on the board, a unit switch) unless
  // the visitor is mid-edit.
  useEffect(() => {
    if (!editing.current) setDraft(show(value, decimals));
  }, [value, decimals]);

  const finish = () => {
    editing.current = false;
    if (abandoned.current) {
      abandoned.current = false;
      // Escape undoes whatever this edit committed while it was typed.
      if (Math.abs(atFocus.current - value) > 1e-9) onCommit(atFocus.current);
      setDraft(show(atFocus.current, decimals));
      return;
    }
    const settled = settleDraftNumber(draft, min, max);
    const typed = parseDraftNumber(draft);
    // A number typed in range was committed as it was typed and `value` is the
    // stored result, so the box shows that. An out-of-range number is clamped
    // and committed now. An empty box goes back to the stored value.
    if (settled !== null && settled !== typed) {
      onCommit(settled);
      setDraft(show(settled, decimals));
    } else {
      setDraft(show(value, decimals));
    }
  };

  return (
    <input
      {...aria}
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      disabled={disabled}
      value={draft}
      onFocus={() => {
        editing.current = true;
        atFocus.current = value;
      }}
      onChange={(event) => {
        editing.current = true;
        const raw = event.target.value;
        setDraft(raw);
        const parsed = parseDraftNumber(raw);
        if (parsed !== null && parsed >= min && parsed <= max) onCommit(parsed);
      }}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          (event.target as HTMLInputElement).blur();
        } else if (event.key === "Escape") {
          abandoned.current = true;
          (event.target as HTMLInputElement).blur();
        }
      }}
      className={className}
    />
  );
}

export default DraftNumberField;
