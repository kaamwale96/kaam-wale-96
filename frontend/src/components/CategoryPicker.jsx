import { useState } from "react";
import "../searchselect.css";

export default function CategoryPicker({ categories, selected, onChange, max = 5 }) {
  const [q, setQ] = useState("");

  const toggle = (slug) => {
    if (selected.includes(slug)) onChange(selected.filter((s) => s !== slug));
    else if (selected.length < max) onChange([...selected, slug]);
  };

  const s = q.trim().toLowerCase();
  const match = (c) =>
    !s || [c.name_hi, c.name_en, c.slug, ...(c.keywords || [])].some((x) => String(x || "").toLowerCase().includes(s));
  const shown = categories.filter((c) => selected.includes(c.slug) || match(c));

  return (
    <>
      {categories.length > 8 && (
        <input
          className="chip-search"
          type="search"
          placeholder="काम का नाम टाइप करें (जैसे: प्लंबर, बिजली)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      )}
      <div className="chips">
        {shown.map((c) => (
          <button
            type="button"
            key={c.slug}
            className={`chip ${selected.includes(c.slug) ? "on" : ""}`}
            onClick={() => toggle(c.slug)}
          >
            {c.icon} {c.name_hi}
          </button>
        ))}
        {shown.length === 0 && <span className="hint">कुछ नहीं मिला</span>}
      </div>
    </>
  );
}