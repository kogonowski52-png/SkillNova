"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "./ui/button";
import { mergeFavorites, setFavorite } from "@/lib/auth/account-actions";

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
function decode(snapshot: string): string[] {
  try {
    const value: unknown = JSON.parse(snapshot);
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter(
              (slug): slug is string =>
                typeof slug === "string" &&
                /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),
            ),
          ),
        ].slice(0, 250)
      : [];
  } catch {
    return [];
  }
}

function writeGuest(snapshot: string) {
  try {
    window.localStorage.setItem(storageKey, snapshot);
    memory = null;
  } catch {
    memory = snapshot;
  }
  window.dispatchEvent(new Event(changeEvent));
}

const FavoriteContext = createContext<{
  saved: string[];
  busy: boolean;
  toggle: (slug: string) => void;
}>({ saved: [], busy: false, toggle: () => {} });

export function FavoritesProvider({
  children,
  accountId,
  initial,
}: {
  children: ReactNode;
  accountId: string | null;
  initial: string[];
}) {
  const local = useSyncExternalStore(subscribe, readFavorites, () => empty);
  const [remote, setRemote] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const synchronizing = useRef(false);

  useEffect(() => {
    if (!accountId || synchronizing.current) return;
    const original = readFavorites();
    const guest = decode(original);
    if (!guest.length) return;
    synchronizing.current = true;
    start(async () => {
      try {
        const merged = await mergeFavorites(guest);
        if (!merged) {
          setNotice(
            "Nie udało się przenieść lokalnych ulubionych. Spróbuj ponownie po ponownym zalogowaniu.",
          );
          return;
        }
        setRemote(merged);
        if (readFavorites() === original) writeGuest(empty);
      } catch {
        setNotice("Synchronizacja ulubionych jest chwilowo niedostępna.");
      } finally {
        synchronizing.current = false;
      }
    });
  }, [accountId]);

  function toggle(slug: string) {
    if (!accountId) {
      const current = decode(readFavorites());
      writeGuest(
        JSON.stringify(
          current.includes(slug)
            ? current.filter((value) => value !== slug)
            : [...current, slug],
        ),
      );
      return;
    }
    if (busy || synchronizing.current) return;
    synchronizing.current = true;
    start(async () => {
      try {
        const saved = await setFavorite(slug, !remote.includes(slug));
        if (saved) {
          setRemote(saved);
          setNotice(null);
        } else {
          setNotice("Nie udało się zapisać ulubionego kursu.");
        }
      } catch {
        setNotice("Nie udało się zapisać ulubionego kursu.");
      } finally {
        synchronizing.current = false;
      }
    });
  }

  return (
    <FavoriteContext.Provider
      value={{
        saved: accountId ? remote : decode(local),
        busy,
        toggle,
      }}
    >
      {children}
      {notice && (
        <p className="favorite-notice" role="status">
          {notice}
        </p>
      )}
    </FavoriteContext.Provider>
  );
}

const noEvents = () => () => {};

export function FavoriteButton({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const { saved, busy, toggle } = useContext(FavoriteContext);
  const active = saved.includes(slug);
  const ready = useSyncExternalStore(
    noEvents,
    () => true,
    () => false,
  );

  return (
    <button
      type="button"
      className="favorite-button"
      onClick={() => toggle(slug)}
      disabled={!ready || busy}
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
  const { saved: selected } = useContext(FavoriteContext);
  const saved = entries.filter(({ slug }) => selected.includes(slug));
  return saved.length ? (
    <div className="course-grid">{saved.map(({ card }) => card)}</div>
  ) : (
    <div className="empty-state">
      <Heart size={33} />
      <h2>Brak zapisanych kursów</h2>
      <p>Użyj serca na karcie kursu, aby dodać go do listy ulubionych.</p>
      <Button asChild>
        <Link href="/kursy">Przejdź do katalogu</Link>
      </Button>
    </div>
  );
}
