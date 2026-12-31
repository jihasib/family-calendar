import React from "react"
"use client";
import { useRef } from "react";
function SheetGrip({ dismiss }) {
  const drag = useRef(null);
  function finish(event, released = false) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    const { sheet, x, y, prior } = state;
    const dy = event.clientY - y;
    const close = released && dy >= Math.max(56, Math.min(128, sheet.offsetHeight * 0.24)) && dy > Math.abs(event.clientX - x);
    const prop = state.legacy ? "transform" : "translate";
    const from = sheet.style[prop];
    sheet.style[prop] = prior;
    if (!sheet.open) return;
    if (close) {
      dismiss();
      return;
    }
    if (!state.legacy && sheet.animate && from !== prior && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      sheet.animate([{ translate: from }, { translate: prior || "0 0" }], { duration: 165, easing: "ease-out" });
  }
  return <div
    className="sheet-grip"
    ref={(el) => {
      if (el && (navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches)) {
        el.dataset.touch = "yes";
        el.closest("dialog")?.setAttribute("data-touch-sheet", "");
      }
    }}
    aria-hidden="true"
    onClick={(event) => event.stopPropagation()}
    onPointerDown={(event) => {
      const sheet = event.currentTarget.closest("dialog");
      if (!sheet?.open || !event.isPrimary || event.pointerType === "mouse" || drag.current) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      const legacy = !("translate" in sheet.style);
      const base = legacy ? getComputedStyle(sheet).transform : "";
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, sheet, legacy, base, prior: legacy ? sheet.style.transform : sheet.style.translate };
    }}
    onPointerMove={(event) => {
      const state = drag.current;
      if (state?.id !== event.pointerId) return;
      const dy = Math.max(0, event.clientY - state.y);
      if (state.legacy) state.sheet.style.transform = "translateY(" + dy + "px) " + (state.base === "none" ? "" : state.base);
      else state.sheet.style.translate = "0 " + dy + "px";
    }}
    onPointerUp={(event) => finish(event, true)}
    onPointerCancel={(event) => finish(event)}
    onLostPointerCapture={(event) => finish(event)}
  />;
}
export {
  SheetGrip
};
