import { useState } from "react";
import { thumb } from "../utils/format";

export default function Avatar({ worker, size = 200, className = "" }) {
  const [broken, setBroken] = useState(false);
  const url = worker.photo?.url;

  if (url && !broken) {
    return (
      <img
        className={`avatar ${className}`}
        src={thumb(url, size)}
        alt={worker.name}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setBroken(true)}
      />
    );
  }
  return <span className={`avatar initial ${className}`}>{worker.name?.trim()?.[0] || "?"}</span>;
}