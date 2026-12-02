import { useEffect, useMemo, useRef, useState } from "react";
import "../searchselect.css";

// Dropdown jisme type karke bhi khoj sakte ho
export default function SearchSelect({
  options,
  value,
  onChange,
  placeholder = "चुनें या टाइप करें",
  emptyLabel = "",
  noResult = "कुछ नहीं मिला",
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const wrap = useRef(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const close = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) {
        setOpen(false);
        setQ("");
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, []);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter((o) => o.label.toLowerCase().includes(s)) : options;
  }, [options, q]);

  const pick = (v) => {
    onChange(v);
    setOpen(false);
    setQ("");
  };

  const onKey = (e) => {
    if (e.key === "Escape") {
      setOpen(false);
      setQ("");
      e.currentTarget.blur();
    } else if (e.key === "Enter") {
      e.preventDefault(); // form submit na ho
      if (list[0]) pick(list[0].value);
    }
  };

  return (
    <div className="ss" ref={wrap}>
      <input
        className="ss-input"
        value={open ? q : selected?.label || ""}
        placeholder={open ? "टाइप करके खोजें" : placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onKeyDown={onKey}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
      />
      {open && (
        <ul className="ss-list" role="listbox">
          {emptyLabel && (
            <li>
              <button type="button" className={`ss-opt ${!value ? "on" : ""}`} onClick={() => pick("")}>
                {emptyLabel}
              </button>
            </li>
          )}
          {list.map((o) => (
            <li key={o.value}>
              <button type="button" className={`ss-opt ${o.value === value ? "on" : ""}`} onClick={() => pick(o.value)}>
                {o.label}
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="ss-none">{noResult}</li>}
        </ul>
      )}
    </div>
  );
}