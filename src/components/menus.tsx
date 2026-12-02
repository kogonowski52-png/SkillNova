"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown, LayoutGrid, Menu, X } from "lucide-react";

export function MenuDisclosure({
  children,
  mobile = false,
}: {
  children: ReactNode;
  mobile?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (ref.current?.open && !ref.current.contains(event.target as Node))
        ref.current.open = false;
    }
    function closeWithEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, []);

  return (
    <details className={mobile ? "mobile-menu" : "mega-disclosure"} ref={ref}>
      <summary
        ref={trigger}
        className={mobile ? "icon-button" : "mega-trigger"}
        aria-label={mobile ? "Menu mobilne" : undefined}
      >
        {mobile ? (
          <>
            <Menu className="menu-open-icon" size={25} />
            <X className="menu-close-icon" size={25} />
          </>
        ) : (
          <>
            <LayoutGrid size={17} /> Kategorie <ChevronDown size={14} />
          </>
        )}
      </summary>
      <div
        className={mobile ? "mobile-menu-panel" : "mega-panel"}
        onClick={(event) => {
          if ((event.target as Element).closest("a") && ref.current)
            ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
