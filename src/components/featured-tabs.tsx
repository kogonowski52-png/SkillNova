"use client";
import { useState, type ReactNode } from "react";

export function FeaturedTabs({
  groups,
}: {
  groups: { label: string; render: ReactNode }[];
}) {
  const [active, setActive] = useState(0);
  return (
    <>
      <div
        className="pill-row"
        role="group"
        aria-label="Kategorie polecanych kursów"
      >
        {groups.map(({ label }, index) => (
          <button
            key={label}
            type="button"
            className="pill"
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="course-grid">{groups[active].render}</div>
    </>
  );
}
