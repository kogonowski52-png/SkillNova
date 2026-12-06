"use client";

import { useState } from "react";

export function ShareArticle({ url, title }: { url: string; title: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Skopiowano adres.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("Nie udało się udostępnić adresu.");
    }
  }
  return (
    <div>
      <button type="button" className="text-link" onClick={share}>
        Udostępnij artykuł
      </button>
      <span role="status"> {message}</span>
    </div>
  );
}
