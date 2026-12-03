"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { filterOptions, type Filters } from "@/domain/filters";
import { Button } from "./ui/button";

const fields = [
  ["kategoria", "Kategoria"],
  ["poziom", "Poziom"],
  ["cena", "Cena"],
  ["format", "Format materiałów"],
  ["dostepnosc", "Dostępność"],
] as const;

export function CatalogFilter({
  values,
  categoryNames,
}: {
  values: Filters;
  categoryNames: Record<string, string>;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <form className="catalog-filter" action="/kursy" method="get">
      <div className="catalog-filter-heading">
        <SlidersHorizontal size={19} />
        <strong>Filtry</strong>
        <Link href="/kursy">Wyczyść</Link>
      </div>
      <button
        className="filter-toggle"
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-controls="catalog-filter-fields"
      >
        <SlidersHorizontal size={18} /> Filtry i sortowanie{" "}
        <ChevronDown size={16} />
      </button>
      <label className="filter-search">
        <span>Szukaj w katalogu</span>
        <span className="filter-input">
          <Search size={16} />
          <input
            type="search"
            defaultValue={values.q}
            name="q"
            maxLength={100}
            placeholder="np. tabele przestawne"
          />
        </span>
      </label>
      <div
        className="filter-fields"
        id="catalog-filter-fields"
        data-expanded={expanded}
      >
        {fields.map(([id, label]) => (
          <label key={id}>
            {label}
            <select name={id} defaultValue={values[id] ?? ""}>
              <option value="">Wszystkie</option>
              {Object.entries(
                id === "kategoria" ? categoryNames : filterOptions[id],
              ).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="check-label">
          <input
            type="checkbox"
            name="darmowe"
            value="1"
            defaultChecked={values.darmowe === "1"}
          />{" "}
          Bezpłatne
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            name="certyfikat"
            value="1"
            defaultChecked={values.certyfikat === "1"}
          />{" "}
          Certyfikat w programie
        </label>
        <label>
          Sortowanie
          <select name="sort" defaultValue={values.sort ?? ""}>
            <option value="">Kolejność katalogu</option>
            {Object.entries(filterOptions.sort)
              .filter(([value]) => value !== "polecane")
              .map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <Button className="filter-submit" type="submit">
        Pokaż wyniki
      </Button>
    </form>
  );
}
