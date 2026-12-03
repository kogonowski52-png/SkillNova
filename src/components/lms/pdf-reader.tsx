"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize,
  Minus,
  Plus,
} from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export default function PdfReader({
  url,
  name,
}: {
  url: string;
  name: string;
}) {
  const reader = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewportRevision, setViewportRevision] = useState(0);
  useEffect(() => {
    const resize = () => setViewportRevision((current) => current + 1);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    let alive = true;
    let dispose: (() => void) | undefined;
    void import("pdfjs-dist")
      .then(async (pdf) => {
        if (!alive) return;
        pdf.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const task = pdf.getDocument({
          url,
          enableXfa: false,
          disableAutoFetch: true,
          disableStream: true,
          rangeChunkSize: 131072,
        });
        dispose = () => {
          void task.destroy().catch(() => undefined);
        };
        const loaded = await task.promise;
        if (alive) setDocument(loaded);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
      dispose?.();
    };
  }, [url, retry]);
  useEffect(() => {
    if (!document) return;
    let active = true;
    let task: RenderTask | undefined;
    void document
      .getPage(page)
      .then(async (pdfPage) => {
        const current = canvas.current;
        if (!active || !current) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const width = Math.min(reader.current?.clientWidth ?? 600, 900) - 24;
        const height = window.innerHeight * (fullscreen ? 0.88 : 0.66) - 24;
        const fit = Math.min(width / base.width, height / base.height);
        const viewport = pdfPage.getViewport({
          scale: Math.max(0.15, fit) * zoom,
        });
        const resolution = Math.min(window.devicePixelRatio || 1, 2);
        current.width = Math.ceil(viewport.width * resolution);
        current.height = Math.ceil(viewport.height * resolution);
        current.style.width = `${viewport.width}px`;
        current.style.height = `${viewport.height}px`;
        task = pdfPage.render({
          canvas: current,
          viewport,
          transform: [resolution, 0, 0, resolution, 0, 0],
        });
        await task.promise;
        if (active) setRendered(true);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [document, page, zoom, fullscreen, viewportRevision]);
  useEffect(() => {
    if (!fullscreen) return;
    const before = window.document.activeElement;
    reader.current?.focus();
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", exit);
    return () => {
      window.removeEventListener("keydown", exit);
      if (before instanceof HTMLElement) before.focus();
    };
  }, [fullscreen]);
  function reload() {
    setError(false);
    setRendered(false);
    setDocument(null);
    setPage(1);
    setRetry(retry + 1);
  }
  return (
    <div
      className={`lms-pdf-reader ${fullscreen ? "lms-pdf-full" : ""}`}
      ref={reader}
      tabIndex={-1}
      aria-label={`Czytnik PDF: ${name}`}
    >
      <div className="lms-pdf-toolbar">
        <div>
          <button
            className="lms-icon-button"
            type="button"
            aria-label="Poprzednia strona"
            disabled={page <= 1}
            onClick={() => {
              setRendered(false);
              setPage(page - 1);
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <span aria-live="polite">
            Strona {page} / {document?.numPages ?? "—"}
          </span>
          <button
            className="lms-icon-button"
            type="button"
            aria-label="Następna strona"
            disabled={!document || page >= document.numPages}
            onClick={() => {
              setRendered(false);
              setPage(page + 1);
            }}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div>
          <button
            className="lms-icon-button"
            type="button"
            aria-label="Pomniejsz"
            disabled={zoom <= 0.75}
            onClick={() => setZoom(zoom - 0.25)}
          >
            <Minus size={17} />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            className="lms-icon-button"
            type="button"
            aria-label="Powiększ"
            disabled={zoom >= 2.5}
            onClick={() => setZoom(zoom + 0.25)}
          >
            <Plus size={17} />
          </button>
          <button
            className="lms-icon-button"
            type="button"
            aria-label={fullscreen ? "Zamknij pełny ekran" : "Pełny ekran"}
            onClick={() => setFullscreen(!fullscreen)}
          >
            <Maximize size={17} />
          </button>
        </div>
      </div>
      {error ? (
        <div className="lms-feedback" role="status">
          Nie udało się otworzyć PDF. Sprawdź dostęp do kursu.{" "}
          <button
            className="lms-button lms-secondary"
            type="button"
            onClick={reload}
          >
            Ponów
          </button>
        </div>
      ) : (
        <div
          className="lms-pdf-pages"
          tabIndex={0}
          role="region"
          aria-label="Strona dokumentu"
        >
          {!rendered && <p role="status">Ładowanie strony PDF…</p>}
          <canvas
            aria-label={`${name}, strona ${page}`}
            role="img"
            ref={canvas}
            hidden={!rendered}
          />
        </div>
      )}
      <a
        className="text-link lms-native"
        href={url.replace("?podglad=1", "?natywny=1")}
        target="_blank"
        rel="noreferrer"
      >
        Otwórz w czytniku przeglądarki <ExternalLink size={14} />
      </a>
    </div>
  );
}
