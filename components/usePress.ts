import { useRef, type PointerEvent } from "react";

/** How far a finger may move, in px, and still count as a tap. */
const SLOP = 8;

/**
 * Pointer handlers for a drawing that shows one chosen value. A mouse passing over only previews: it
 * chooses on a press, or a drag that began here. A finger chooses on a tap, so a swipe that scrolls
 * the page changes nothing.
 */
export function usePress<E extends Element>(choose: (e: PointerEvent<E>) => void, preview?: (e: PointerEvent<E>) => void, cancel?: () => void) {
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  const start = (e: PointerEvent<E>) => ({ id: e.pointerId, x: e.clientX, y: e.clientY });
  return {
    onPointerDown(e: PointerEvent<E>) {
      if (e.button !== 0) return;
      down.current = start(e);
      if (e.pointerType === "mouse") choose(e);
    },
    onPointerMove(e: PointerEvent<E>) {
      const from = down.current;
      if (e.pointerType === "mouse") {
        if (from && e.buttons & 1) return choose(e);
      } else if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLOP) down.current = null;
      preview?.(e);
    },
    onPointerUp(e: PointerEvent<E>) {
      if (e.pointerType !== "mouse" && down.current?.id === e.pointerId) choose(e);
      down.current = null;
    },
    onPointerCancel() {
      down.current = null;
      cancel?.();
    },
  };
}
