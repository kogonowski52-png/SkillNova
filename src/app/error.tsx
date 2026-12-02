"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="section container empty-state">
      <h1>Nie udało się wczytać strony</h1>
      <p>Spróbuj ponownie.</p>
      <Button onClick={reset}>Odśwież widok</Button>
    </section>
  );
}
