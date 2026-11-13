export default function CategoryPicker({ categories, selected, onChange, max = 5 }) {
  const toggle = (slug) => {
    if (selected.includes(slug)) onChange(selected.filter((s) => s !== slug));
    else if (selected.length < max) onChange([...selected, slug]);
  };

  return (
    <div className="chips">
      {categories.map((c) => (
        <button
          type="button"
          key={c.slug}
          className={`chip ${selected.includes(c.slug) ? "on" : ""}`}
          onClick={() => toggle(c.slug)}
        >
          {c.icon} {c.name_hi}
        </button>
      ))}
    </div>
  );
}