"use client";
export default function Segmented({ options, value, onChange, name }) {
  return (
    <div className="seg" role="group" aria-label={name}>
      {options.map((o) => {
        const v = typeof o === "object" ? o.value : o;
        const label = typeof o === "object" ? o.label : String(o);
        return (
          <button type="button" key={v} aria-pressed={value === v} title={o.hint || ""} onClick={() => onChange(v)}>
            {label}
          </button>
        );
      })}
    </div>
  );
}
