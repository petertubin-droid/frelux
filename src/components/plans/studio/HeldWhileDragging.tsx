/**
 * Holds what it wraps as it was while a drag on the board is under way.
 *
 * A drag on the board changes the plan on every pointer step, and the studio
 * re-rendered everything with it: the palette's forty-odd tiles, every
 * inspector group, the cost panel. On a mid-range phone that took longer than
 * a frame, so a dragged room trailed behind the finger (2026-12-24). None of
 * it can change mid-drag except the readouts, which already wait for the
 * drag to settle, so it is redrawn once when the drag starts and once when it
 * ends, and skipped in between.
 */
import { memo, type ReactNode } from "react";

export const HeldWhileDragging = memo(
  function HeldWhileDragging({
    children,
  }: {
    held: boolean;
    children: ReactNode;
  }) {
    return <>{children}</>;
  },
  (previous, next) => previous.held && next.held,
);
