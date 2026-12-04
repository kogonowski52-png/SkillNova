"use client";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Search, X } from "lucide-react";
import { searchOfferCourses } from "@/lib/commerce/offer-actions";

type Member = { id: string; title: string; assessment: string };
type Results = Awaited<ReturnType<typeof searchOfferCourses>>;

export function CoursePicker({
  initial,
  seed,
  path,
}: {
  initial: Member[];
  seed: Results;
  path: boolean;
}) {
  const [results, setResults] = useState(seed);
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(1);
  const [members, setMembers] = useState(initial);
  const [busy, start] = useTransition();
  function find(search: string, index: number) {
    start(async () => {
      const result = await searchOfferCourses(search, index);
      setResults(result);
      setPage(index);
      setApplied(search);
    });
  }
  function reorder(index: number, offset: number) {
    const next = [...members];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setMembers(next);
  }
  return (
    <div className="offer-picker9">
      <div>
        <h3>Skład i kolejność nauki</h3>
        <ol className="offer-picker-rows9">
          {members.map((member, index) => (
            <li key={member.id}>
              <div>
                <strong>{member.title}</strong>
                <small>
                  {member.id}
                  {member.assessment && " · wymagany egzamin"}
                </small>
              </div>
              <div>
                <button
                  type="button"
                  className="adm-button adm-small"
                  disabled={index === 0}
                  onClick={() => reorder(index, -1)}
                  aria-label={`Przesuń wyżej ${member.title}`}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="adm-button adm-small"
                  disabled={index === members.length - 1}
                  onClick={() => reorder(index, 1)}
                  aria-label={`Przesuń niżej ${member.title}`}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="adm-button adm-small"
                  onClick={() =>
                    setMembers(members.filter((item) => item.id !== member.id))
                  }
                  aria-label={`Usuń ${member.title}`}
                >
                  <X size={15} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        {!members.length && <p>Wybierz przynajmniej jeden kurs.</p>}
        <input
          type="hidden"
          name="members"
          value={members
            .map((m) => `${m.id}${m.assessment ? " " + m.assessment : ""}`)
            .join("\n")}
        />
      </div>
      <div>
        <h3>Katalog kursów</h3>
        <label className="offer-field9">
          Nazwa lub identyfikator{" "}
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                find(query, 1);
              }
            }}
          />
        </label>
        <button
          className="adm-button"
          type="button"
          disabled={busy}
          onClick={() => find(query, 1)}
        >
          <Search size={16} /> Szukaj
        </button>
        <p role="status">
          {busy
            ? "Wyszukiwanie…"
            : results
              ? `${results.total} kursów · strona ${page}`
              : "Pobieranie katalogu jest chwilowo niedostępne."}
        </p>
        <ul className="offer-picker-rows9">
          {results?.rows.map((entry) => {
            const selected = members.find((member) => member.id === entry.id);
            return (
              <li key={entry.id}>
                <div>
                  <strong>{entry.title}</strong>
                  <small>
                    {entry.id} · {entry.ready ? "gotowy" : "brak gotowości"}
                  </small>
                  {path && selected && entry.exam && (
                    <label>
                      <input
                        type="checkbox"
                        checked={!!selected.assessment}
                        onChange={(e) => {
                          const assessment = e.target.checked
                            ? (entry.exam ?? "")
                            : "";
                          setMembers(
                            members.map((m) =>
                              m.id === entry.id ? { ...m, assessment } : m,
                            ),
                          );
                        }}
                      />{" "}
                      Wymagaj egzaminu
                    </label>
                  )}
                </div>
                <button
                  type="button"
                  className="adm-button adm-small"
                  disabled={!!selected || members.length >= 250}
                  onClick={() =>
                    setMembers([
                      ...members,
                      { id: entry.id, title: entry.title, assessment: "" },
                    ])
                  }
                  aria-label={`Dodaj ${entry.title}`}
                >
                  <Plus size={16} />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="offer-pagination9">
          <button
            type="button"
            className="adm-button"
            disabled={page <= 1 || busy}
            onClick={() => find(applied, page - 1)}
          >
            Poprzednia
          </button>
          <button
            type="button"
            className="adm-button"
            disabled={!results || results.total <= page * 12 || busy}
            onClick={() => find(applied, page + 1)}
          >
            Następna
          </button>
        </div>
      </div>
    </div>
  );
}
