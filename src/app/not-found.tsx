import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return (
    <section className="section container empty-state">
      <h1>Nie znaleziono strony</h1>
      <p>Sprawdź adres lub wróć do katalogu SkillNova.</p>
      <Button asChild>
        <Link href="/kursy">Przejdź do kursów</Link>
      </Button>
    </section>
  );
}
