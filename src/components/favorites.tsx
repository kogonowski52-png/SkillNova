"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "./ui/button";

const storageKey = "kursavio:favorites";
const legacyStorageKey = "skillnova:favorites";
const changeEvent = "kursavio-favorites-changed";
const empty = "[]";
let memory: string | null = null;

function readFavorites() {
  if (memory !== null) return memory;
  try {
    return (
      window.localStorage.getItem(storageKey) ??
      window.localStorage.getItem(legacyStorageKey) ??
      empty
    );
  } catch {
    return empty;
  }
}
function subscribe(listener: () => void) {
  window.addEventListener(changeEvent, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener("storage", listener);
  };
}
function useFavorites(): string[] {
  const snapshot = useSyncExternalStore(subscribe, readFavorites, () => empty);
  try {
    const value: unknown = JSON.parse(snapshot);
    return Array.isArray(value)
      ? value.filter((slug): slug is string => typeof slug === "string")
      : [];
  } catch {
    return [];
  }
}

export function FavoriteButton({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const favorites = useFavorites();
  const active = favorites.includes(slug);

  function toggle() {
    const snapshot = JSON.stringify(
      active ? favorites.filter((item) => item !== slug) : [...favorites, slug],
    );
    try {
      window.localStorage.setItem(storageKey, snapshot);
      memory = null;
    } catch {
      memory = snapshot;
    }
    window.dispatchEvent(new Event(changeEvent));
  }

  return (
    <button
      type="button"
      className="favorite-button"
      onClick={toggle}
      aria-label={`Ulubione: ${title}`}
      aria-pressed={active}
    >
      <Heart size={17} fill={active ? "currentColor" : "none"} />
    </button>
  );
}

export function FavoritesList({
  entries,
}: {
  entries: { slug: string; card: ReactNode }[];
}) {
  const selected = useFavorites();
  const saved = entries.filter(({ slug }) => selected.includes(slug));
  return saved.length ? (
    <div className="course-grid">{saved.map(({ card }) => card)}</div>
  ) : (
    <div className="empty-state">
      <Heart size={33} />
      <h2>Brak zapisanych kursów</h2>
      <p>
        Użyj serca na karcie kursu, aby dodać go do listy na tym urządzeniu.
      </p>
      <Button asChild>
        <Link href="/kursy">Przejdź do katalogu</Link>
      </Button>
    </div>
  );
}
