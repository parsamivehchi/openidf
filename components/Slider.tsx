"use client";

import type { CSSProperties } from "react";

/** A native range input: arrows, Home and End work, and the value is spoken as its words. */
export function Slider({ id, name, max, value, text, ticks, onChange }: { id: string; name: string; max: number; value: number; text: string; ticks: string[]; onChange: (v: number) => void }) {
  return (
    <div className="oi-slider">
      <div className="oi-slider-head">
        <label htmlFor={id}>{name}</label>
        <b aria-hidden>{text}</b>
      </div>
      <input id={id} type="range" className="sw-range" min={0} max={max} step={1} value={value} aria-valuetext={text} style={{ "--p": `${(value / max) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="oi-ticks" aria-hidden>
        {ticks.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </div>
  );
}
