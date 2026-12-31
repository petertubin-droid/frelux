/**
 * A money box that keeps what the owner is typing. The stored number is
 * updated on every keystroke, but the box itself is not rewritten from it
 * while it has focus, so "12." can become "12.5", a German "1.250.000"
 * stays as typed, and the box can be emptied to start again.
 */
import { useEffect, useRef, useState } from "react";
import { readAmount } from "@/lib/build-tracker/read-amount";
import { activeNumberLocale } from "@/lib/international/currency-format";

interface Props {
  value: number;
  onValue: (value: number) => void;
  "aria-label": string;
  className?: string;
  placeholder?: string;
  /** Shown as empty instead of 0, for a stage with no budget yet. */
  blankWhenZero?: boolean;
}

// Grouped the way the page shows money (1,500,000 / 1.500.000 / 1 500 000),
// which the box reads straight back.
const show = (value: number, blankWhenZero?: boolean) => {
  if (blankWhenZero && !value) return "";
  try {
    return new Intl.NumberFormat(activeNumberLocale(), {
      maximumFractionDigits: 2,
      useGrouping: true,
    }).format(value);
  } catch {
    return String(value);
  }
};

export default function AmountInput({
  value,
  onValue,
  className,
  placeholder,
  blankWhenZero,
  ...rest
}: Props) {
  const [text, setText] = useState(() => show(value, blankWhenZero));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(show(value, blankWhenZero));
  }, [value, blankWhenZero]);
  const unreadable = text.trim() !== "" && readAmount(text) === null;
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-label={rest["aria-label"]}
      aria-invalid={unreadable || undefined}
      className={className}
      placeholder={placeholder}
      value={text}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        setText(show(value, blankWhenZero));
      }}
      onChange={(event) => {
        setText(event.target.value);
        const next = event.target.value.trim()
          ? readAmount(event.target.value)
          : 0;
        if (next !== null && next !== value) onValue(next);
      }}
    />
  );
}
