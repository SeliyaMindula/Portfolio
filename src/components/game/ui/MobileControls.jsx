import React, { useRef } from "react";
import { useStoreValue } from "../engine/store";

const RADIUS = 56;

/**
 * Touch controls: a virtual joystick (left), drag-to-look anywhere else,
 * plus Interact and Sprint buttons. Writes straight into the shared input
 * ref so no React state changes per touch move.
 */
const MobileControls = ({ inputRef, store, onInteract, onFire }) => {
  const canInteract = useStoreValue(store, (s) => Boolean(s.targetId));
  const shooting = useStoreValue(store, (s) => s.rangeStatus === "running");
  const knobRef = useRef(null);
  const stickId = useRef(null);
  const stickCentre = useRef({ x: 0, y: 0 });
  const looks = useRef(new Map());

  const setKnob = (dx, dy) => {
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  const updateStick = (event) => {
    const dx = event.clientX - stickCentre.current.x;
    const dy = event.clientY - stickCentre.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, RADIUS);
    const nx = dist ? (dx / dist) * clamped : 0;
    const ny = dist ? (dy / dist) * clamped : 0;
    setKnob(nx, ny);
    const strength = clamped / RADIUS;
    const deadZone = strength < 0.12 ? 0 : 1;
    inputRef.current.moveX = (nx / RADIUS) * deadZone;
    inputRef.current.moveY = (-ny / RADIUS) * deadZone;
  };

  const endStick = () => {
    stickId.current = null;
    inputRef.current.moveX = 0;
    inputRef.current.moveY = 0;
    setKnob(0, 0);
  };

  return (
    <div className="absolute inset-0 z-20 touch-none select-none">
      {/* Look surface */}
      <div
        className="absolute inset-0"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          looks.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        }}
        onPointerMove={(event) => {
          const last = looks.current.get(event.pointerId);
          if (!last) return;
          inputRef.current.lookX += event.clientX - last.x;
          inputRef.current.lookY += event.clientY - last.y;
          looks.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        }}
        onPointerUp={(event) => looks.current.delete(event.pointerId)}
        onPointerCancel={(event) => looks.current.delete(event.pointerId)}
      />

      {/* Joystick */}
      <div
        className="absolute bottom-8 left-6 flex h-36 w-36 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] backdrop-blur-sm"
        aria-hidden="true"
        onPointerDown={(event) => {
          event.stopPropagation();
          event.currentTarget.setPointerCapture?.(event.pointerId);
          const rect = event.currentTarget.getBoundingClientRect();
          stickCentre.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          stickId.current = event.pointerId;
          updateStick(event);
        }}
        onPointerMove={(event) => {
          if (stickId.current === event.pointerId) updateStick(event);
        }}
        onPointerUp={endStick}
        onPointerCancel={endStick}
      >
        <div
          ref={knobRef}
          className="h-14 w-14 rounded-full border border-indigo-200/60 bg-indigo-400/40 shadow-[0_0_24px_rgba(129,140,248,0.6)]"
        />
      </div>

      <div className="absolute bottom-10 right-6 flex flex-col items-end gap-3">
        {shooting && (
          <button
            type="button"
            onPointerDown={(event) => {
              event.stopPropagation();
              onFire();
            }}
            className="h-24 w-24 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 text-base font-black uppercase tracking-wider text-white shadow-lg shadow-emerald-500/40 active:scale-95"
          >
            Fire
          </button>
        )}
        <button
          type="button"
          onPointerDown={(event) => {
            event.stopPropagation();
            inputRef.current.sprint = !inputRef.current.sprint;
            event.currentTarget.dataset.on = inputRef.current.sprint ? "true" : "false";
          }}
          data-on="false"
          className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-slate-100 data-[on=true]:border-indigo-300 data-[on=true]:bg-indigo-500/40"
          aria-label="Toggle sprint"
        >
          Sprint
        </button>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onInteract}
          disabled={!canInteract}
          className="h-20 w-20 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-sm font-bold text-white shadow-lg shadow-indigo-500/40 transition disabled:from-slate-600 disabled:to-slate-700 disabled:opacity-60 disabled:shadow-none"
        >
          Interact
        </button>
      </div>
    </div>
  );
};

export default MobileControls;
