import { snapToolbarPosition, type ToolbarPosition } from "./position";

/** Bind a toolbar drag to its canvas; the returned disposer also cancels an active drag. */
export function bindToolbarDrag(
  bar: HTMLElement,
  root: HTMLElement,
  restore: () => void,
  commit: (position: ToolbarPosition) => void,
): () => void {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  let drag: {
    pointerId: number;
    x: number;
    y: number;
    left: number;
    top: number;
    width: number;
    height: number;
    moved: boolean;
  } | null = null;
  let suppressClick = false;
  let clickTimer = 0;
  bar.classList.add("is-draggable");

  const reset = () => {
    const pointerId = drag?.pointerId;
    drag = null;
    doc.removeEventListener("pointermove", move, true);
    doc.removeEventListener("pointerup", finish, true);
    doc.removeEventListener("pointercancel", cancel, true);
    doc.removeEventListener("keydown", key, true);
    win.removeEventListener("blur", cancel);
    bar.classList.remove("is-dragging");
    if (pointerId !== undefined && bar.hasPointerCapture(pointerId)) {
      bar.releasePointerCapture(pointerId);
    }
  };
  const suppress = () => {
    suppressClick = true;
    win.clearTimeout(clickTimer);
    clickTimer = win.setTimeout(() => {
      suppressClick = false;
    }, 300);
  };
  const cancel = () => {
    const moved = drag?.moved;
    reset();
    if (moved) {
      suppress();
      restore();
    }
  };
  const key = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  };
  const move = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    if (event.pointerType === "mouse" && event.buttons === 0) {
      cancel();
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) {
      return;
    }
    if (!drag.moved) {
      drag.moved = true;
      bar.classList.add("is-dragging");
      bar.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    event.stopPropagation();
    const bounds = root.getBoundingClientRect();
    const left = Math.max(0, Math.min(bounds.width - drag.width, drag.left + dx));
    const top = Math.max(0, Math.min(bounds.height - drag.height, drag.top + dy));
    bar.setCssStyles({
      left: `${left}px`,
      top: `${top}px`,
      right: "auto",
      bottom: "auto",
      transform: "none",
    });
  };
  const finish = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    const moved = drag.moved;
    const position = moved
      ? snapToolbarPosition(bar.getBoundingClientRect(), root.getBoundingClientRect())
      : null;
    reset();
    if (position) {
      event.preventDefault();
      event.stopPropagation();
      suppress();
      commit(position);
    }
  };
  const down = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || drag) {
      return;
    }
    const bounds = root.getBoundingClientRect();
    const rect = bar.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: rect.left - bounds.left,
      top: rect.top - bounds.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    doc.addEventListener("pointermove", move, true);
    doc.addEventListener("pointerup", finish, true);
    doc.addEventListener("pointercancel", cancel, true);
    doc.addEventListener("keydown", key, true);
    win.addEventListener("blur", cancel);
  };
  const click = (event: MouseEvent) => {
    if (suppressClick) {
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  const contextmenu = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  bar.addEventListener("pointerdown", down, true);
  bar.addEventListener("click", click, true);
  bar.addEventListener("contextmenu", contextmenu);
  return () => {
    cancel();
    win.clearTimeout(clickTimer);
    bar.removeEventListener("pointerdown", down, true);
    bar.removeEventListener("click", click, true);
    bar.removeEventListener("contextmenu", contextmenu);
  };
}
