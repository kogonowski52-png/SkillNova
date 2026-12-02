"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { normalize } from "@/domain/text";

export type SearchItem = { title: string; slug: string; terms: string };

export function HeaderSearch({ items }: { items: SearchItem[] }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  const matches =
    words.length && query.trim().length > 1
      ? items
          .filter((item) => words.every((word) => item.terms.includes(word)))
          .slice(0, 5)
      : [];
  return (
    <form
      className="header-search"
      action="/kursy"
      role="search"
      aria-label="Szukaj w serwisie"
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setFocused(false);
      }}
    >
      <Search size={19} aria-hidden="true" />
      <input
        id={id}
        type="search"
        name="q"
        maxLength={100}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setFocused(true);
        }}
        placeholder="Czego chcesz się nauczyć?"
        aria-label="Szukaj kursów"
        autoComplete="off"
      />
      <button
        type="submit"
        className="search-submit"
        aria-label="Wyświetl wyniki wyszukiwania"
      >
        <ArrowUpRight size={15} />
      </button>
      {!!matches.length && focused && (
        <ul className="search-suggestions" aria-label="Sugestie kursów">
          {matches.map((item) => (
            <li key={item.slug}>
              <Link
                onClick={() => setFocused(false)}
                href={`/kursy/${item.slug}`}
              >
                {item.title}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
