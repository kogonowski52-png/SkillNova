"use client";
import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { Area, Field } from "./forms";

export function UploadMaterial({ course }: { course?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [percent, setPercent] = useState(0);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [over, setOver] = useState(false);
  const requestId = useRef<string | null>(null);
  const update = (value: File | null) => {
    setFile(value);
    setPercent(0);
    setMessage("");
    setSuccess(false);
    requestId.current = null;
  };
  return (
    <form
      className="adm-form adm-form-grid"
      onChange={(event) => {
        if (
          !(event.target instanceof HTMLInputElement) ||
          event.target.name !== "file"
        )
          requestId.current = null;
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!file || running) return;
        const data = new FormData(event.currentTarget);
        requestId.current ??= crypto.randomUUID();
        data.set("file", file);
        data.set("request", requestId.current);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/administracja/materialy/plik");
        xhr.upload.onprogress = (progress) => {
          if (progress.lengthComputable)
            setPercent(
              Math.min(
                99,
                Math.floor((progress.loaded * 100) / progress.total),
              ),
            );
        };
        xhr.onload = () => {
          setRunning(false);
          const good = xhr.status >= 200 && xhr.status < 300;
          setSuccess(good);
          setPercent(good ? 100 : 0);
          try {
            setMessage(JSON.parse(xhr.responseText).message);
          } catch {
            setMessage("Nie udało się przesłać pliku.");
          }
        };
        xhr.onerror = () => {
          setRunning(false);
          setMessage("Połączenie zostało przerwane. Ponów tę samą próbę.");
        };
        setRunning(true);
        setSuccess(false);
        setMessage("");
        xhr.send(data);
      }}
    >
      <label
        className="adm-drop adm-span"
        data-over={over}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (!running) update(event.dataTransfer.files[0] ?? null);
        }}
      >
        <UploadCloud size={26} />
        <b>{file?.name ?? "Przeciągnij plik lub wybierz go z dysku"}</b>
        <span>PDF, arkusze, dokumenty, grafiki, audio i wideo · do 25 MB</span>
        <input
          type="file"
          name="file"
          aria-label="Wybierz plik"
          accept=".pdf,.xlsx,.docx,.pptx,.csv,.txt,.zip,.png,.jpg,.jpeg,.webp,.mp3,.mp4"
          disabled={running}
          onChange={(event) => update(event.currentTarget.files?.[0] ?? null)}
        />
      </label>
      <Field
        name="course"
        label="Identyfikator kursu"
        value={course}
        placeholder="SN-001"
        required
      />
      <Field name="version" label="Wersja kursu" required placeholder="1.0.0" />
      <Field name="module" label="Moduł" type="number" min={1} required />
      <Field name="lesson" label="Lekcja" type="number" min={1} required />
      <Field
        name="file_version"
        label="Wersja materiału"
        required
        value="1.0.0"
      />
      <Area
        name="description"
        label="Opis materiału"
        rows={2}
        maxLength={2000}
      />
      {(running || percent > 0) && (
        <progress
          className="adm-span"
          aria-label="Postęp przesyłania"
          max={100}
          value={percent}
        />
      )}
      <div className="adm-form-end">
        <button className="adm-button" disabled={!file || running || success}>
          {running ? "Przesyłanie…" : "Prześlij plik"}
        </button>
        {message && (
          <p
            role={success ? "status" : "alert"}
            className={`adm-message ${success ? "adm-success" : "adm-error"}`}
          >
            {message}
          </p>
        )}
        {success && (
          <button
            type="button"
            className="adm-button adm-secondary"
            onClick={() => location.reload()}
          >
            Odśwież bibliotekę
          </button>
        )}
      </div>
    </form>
  );
}
export function ClearUploads() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="adm-inline">
      <button
        className="adm-button adm-secondary"
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const response = await fetch("/administracja/materialy/plik", {
              method: "DELETE",
            });
            setMessage((await response.json()).message);
          } catch {
            setMessage("Nie udało się zakończyć sprzątania.");
          } finally {
            setBusy(false);
          }
        }}
      >
        Posprzątaj wygasłe rezerwacje
      </button>
      {message && <span role="status">{message}</span>}
    </div>
  );
}
