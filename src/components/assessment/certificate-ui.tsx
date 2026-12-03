"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Copy, Share2 } from "lucide-react";
const PdfReader = dynamic(() => import("@/components/lms/pdf-reader"), {
  ssr: false,
  loading: () => <p role="status">Otwieranie czytnika certyfikatu…</p>,
});
export function CertificatePdf({ url, title }: { url: string; title: string }) {
  return <PdfReader url={url} name={title} />;
}
export function CertificateShare({
  href,
  title,
}: {
  href: string;
  title: string;
}) {
  const [notice, setNotice] = useState("");
  async function share(native: boolean) {
    try {
      if (native && navigator.share) {
        await navigator.share({ title, url: href });
        setNotice("Link przekazany do udostępnienia.");
        return;
      }
      await navigator.clipboard.writeText(href);
      setNotice("Skopiowano link weryfikacyjny.");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setNotice("Skopiuj odnośnik z pola poniżej.");
    }
  }
  return (
    <div className="exam-share">
      <div className="exam-button-row">
        <button
          type="button"
          className="exam-button secondary"
          onClick={() => void share(false)}
        >
          <Copy size={17} /> Kopiuj link
        </button>
        <button
          type="button"
          className="exam-button secondary"
          onClick={() => void share(true)}
        >
          <Share2 size={17} /> Udostępnij
        </button>
      </div>
      <label className="exam-response">
        Link weryfikacyjny
        <input
          value={href}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
