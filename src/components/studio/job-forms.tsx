"use client";
import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileArchive, RefreshCw, Shield } from "lucide-react";
import { Check, Hidden, Select, Status } from "@/components/admin/forms";
import { enqueueStudioBatch, studioJobForm } from "@/lib/studio/actions";

export function JobForm({
  operation,
  label,
  children,
  mfa = true,
}: {
  operation: Parameters<typeof studioJobForm>[0];
  label: string;
  children: React.ReactNode;
  mfa?: boolean;
}) {
  const [state, action, pending] = useActionState(
    studioJobForm.bind(null, operation),
    {},
  );
  return (
    <form className="adm-form adm-form-stack" action={action}>
      {children}
      <div className="adm-form-end">
        {mfa ? (
          <button className="adm-button" type="submit" disabled={pending}>
            {pending ? "Zapisuję…" : label}
          </button>
        ) : (
          <Link href="/administracja/mfa" className="adm-button adm-secondary">
            <Shield size={15} /> Potwierdź dostęp MFA
          </Link>
        )}
        <Status state={state} />
      </div>
    </form>
  );
}
export function RefreshJobs() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="adm-button adm-secondary"
      onClick={() => router.refresh()}
    >
      <RefreshCw size={15} /> Odśwież stan
    </button>
  );
}
export function BookForm({
  id,
  version,
  revision,
}: {
  id: string;
  version: string;
  revision: number;
}) {
  return (
    <JobForm operation="handbook" label="Zleć generowanie">
      <Hidden values={{ course: id, version, revision }} />
      <Select
        name="template"
        label="Paleta wydania"
        options={[
          ["violet", "Fiolet akademii"],
          ["emerald", "Zieleń arkusza"],
          ["navy", "Niebieski warsztat"],
        ]}
        value="emerald"
      />
      <Check
        name="solutions"
        label="Uwzględnij rozwiązania w podręczniku"
        checked
      />
    </JobForm>
  );
}
type UploadRow = {
  name: string;
  state: string;
  id?: string;
  error?: string;
  progress?: number;
};
export function PackageUpload() {
  const [entries, setEntries] = useState<UploadRow[]>([]);
  const [selection, setSelection] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const cancel = useRef(false);
  const run = async (files: File[]) => {
    if (busy || !files.length) return;
    cancel.current = false;
    setBusy(true);
    setEntries(files.map((file) => ({ name: file.name, state: "Oczekuje" })));
    for (let i = 0; i < files.length; i++) {
      if (cancel.current) {
        setEntries((previous) =>
          previous.map((row, index) =>
            index >= i ? { ...row, state: "Wstrzymano" } : row,
          ),
        );
        break;
      }
      const uploaded = await new Promise<UploadRow>((resolve) => {
        const file = files[i],
          data = new FormData();
        data.append("package", file);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/administracja/studio/import/plik");
        xhr.upload.onprogress = (progress) => {
          if (progress.lengthComputable) {
            const percent = Math.min(
              99,
              Math.floor((progress.loaded * 100) / progress.total),
            );
            setEntries((previous) =>
              previous.map((row, index) =>
                i === index
                  ? {
                      ...row,
                      state: "Przesyłanie i walidacja",
                      progress: percent,
                    }
                  : row,
              ),
            );
          }
        };
        xhr.onload = () => {
          try {
            const result = JSON.parse(xhr.responseText);
            resolve(
              typeof result.id === "string"
                ? {
                    name: file.name,
                    state: "Raport próbny gotowy",
                    id: result.id,
                    progress: 100,
                  }
                : {
                    name: file.name,
                    state: "Błąd",
                    error:
                      typeof result.error === "string"
                        ? result.error
                        : "Paczka nie przeszła kontroli.",
                  },
            );
          } catch {
            resolve({
              name: file.name,
              state: "Błąd",
              error: "Brak odpowiedzi importera.",
            });
          }
        };
        xhr.onerror = () =>
          resolve({
            name: file.name,
            state: "Błąd",
            error: "Połączenie zostało przerwane.",
          });
        xhr.send(data);
      });
      setEntries((previous) =>
        previous.map((row, index) => (i === index ? uploaded : row)),
      );
    }
    setBusy(false);
  };
  return (
    <div className="adm-stack">
      <label
        className="adm-drop"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (!busy)
            setSelection(Array.from(event.dataTransfer.files).slice(0, 12));
        }}
      >
        <FileArchive size={27} />
        <b>Wybierz lub przeciągnij paczki kursów</b>
        <span>
          Do 12 paczek ZIP, do 40 MiB każda. Każdy kurs otrzyma osobne zadanie.
        </span>
        <input
          type="file"
          accept=".zip,application/zip"
          multiple
          disabled={busy}
          onChange={(event) =>
            setSelection(Array.from(event.target.files ?? []).slice(0, 12))
          }
        />
      </label>
      {selection.length > 0 && (
        <p className="adm-meta">
          Wybrano {selection.length}{" "}
          {selection.length === 1 ? "paczkę" : "paczek"}.
        </p>
      )}
      <div className="adm-inline">
        <button
          type="button"
          className="adm-button"
          disabled={busy || !selection.length}
          onClick={() => void run(selection)}
        >
          Sprawdź paczki
        </button>
        {busy && (
          <button
            type="button"
            className="adm-button adm-secondary"
            onClick={() => {
              cancel.current = true;
            }}
          >
            Wstrzymaj kolejne przesłania
          </button>
        )}
      </div>
      {entries.map((item, index) => (
        <div className="studio-history" key={index}>
          <div>
            <b>{item.name}</b>
            <small>{item.state}</small>
            {item.error && (
              <p role="alert" className="adm-bad">
                {item.error}
              </p>
            )}
          </div>
          {item.progress !== undefined && (
            <progress
              value={item.progress}
              max={100}
              aria-label={"Przesyłanie " + item.name}
            />
          )}
          {item.id && (
            <Link
              className="adm-text-link"
              href={"/administracja/studio/import/" + item.id}
            >
              Otwórz raport próbny
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}

export function ApproveBatch({
  jobs,
  mfa,
}: {
  jobs: { id: string; digest: string; course: string; version: string }[];
  mfa: boolean;
}) {
  const [state, action, pending] = useActionState(enqueueStudioBatch, {});
  if (!jobs.length) return null;
  if (!mfa)
    return (
      <Link className="adm-button adm-secondary" href="/administracja/mfa">
        Potwierdź MFA przed zatwierdzeniem partii
      </Link>
    );
  return (
    <form className="adm-form adm-form-stack" action={action}>
      <fieldset className="studio-fieldset">
        <legend>Wybierz maksymalnie 12 sprawdzonych paczek</legend>
        {jobs.map(({ id, digest, course, version }) => (
          <label key={id} className="adm-check">
            <input type="checkbox" name="job" value={id + ":" + digest} />
            <span>
              <Link href={"/administracja/studio/import/" + id}>
                {course} · {version}
              </Link>
              <br />
              <code className="studio-hash">{digest}</code>
            </span>
          </label>
        ))}
      </fieldset>
      <Check
        name="confirmed"
        label="Potwierdzam sprawdzenie wszystkich zaznaczonych raportów"
        required
      />
      <div className="adm-form-end">
        <button className="adm-button" type="submit" disabled={pending}>
          {pending ? "Zatwierdzam…" : "Zatwierdź zaznaczone szkice"}
        </button>
        <Status state={state} />
      </div>
    </form>
  );
}
