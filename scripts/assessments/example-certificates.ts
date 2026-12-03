import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Certificate } from "../../src/domain/assessment";
import { renderCertificate } from "../../src/lib/assessment/certificate-pdf";

async function generate() {
  const directory = process.argv[2] ?? "docs/certyfikaty-testowe";
  await mkdir(directory, { recursive: true });
  const sample: Certificate = {
    id: "b2cb4f5c-b75e-4d58-aedf-ece3c51ba113",
    token: "69707a14-5727-4e51-958e-ba6cb7e1fb35",
    serial: "KV-2026-000001",
    issued: "2026-12-03T12:00:00Z",
    completed: "2026-12-03T11:45:00Z",
    first: "Łucja Maria",
    last: "Źródełko-Świątek",
    title: "Domowy budżet w Excelu",
    version: "1.0.0",
    template: "course-v1",
    revoked: null,
    competencies: [
      "Porządkowanie danych o planowanych i rzeczywistych wydatkach",
      "Obliczanie odchyleń i kontrola wartości w arkuszu",
      "Interpretowanie danych i przygotowanie decyzji budżetowej",
    ],
    estimated: 54,
    score: 93,
    issuer: "Kursavio · wystawca testowy",
    issuerDetails: "Fikcyjne dane do sprawdzenia składu i kodu QR.",
    origin: "https://kursavio.pl",
    example: true,
  };
  const path: Certificate = {
    ...sample,
    id: "5d173f31-cc91-4c63-8bc0-b435d68b1a3e",
    token: "da811c1b-023e-4c24-92d8-6bb050391699",
    serial: "KV-2026-000002",
    first: "Aleksandra Małgorzata",
    last: "Żółkiewska-Podlesińska-Korzeniowska",
    title:
      "Praca z arkuszami, automatyzacja codziennych zadań oraz projektowanie skutecznych poleceń dla modeli językowych",
    template: "path-v1",
    estimated: 390,
    score: null,
    competencies: [
      "Przygotowywanie czytelnych raportów na bazie danych źródłowych",
      "Projektowanie sprawdzalnych poleceń z kontekstem i formatem",
      "Planowanie procesów i weryfikowanie rezultatów",
    ],
  };
  for (const [file, certificate] of [
    ["kurs.pdf", sample],
    ["sciezka.pdf", path],
  ] as const) {
    await writeFile(
      join(directory, file),
      await renderCertificate(certificate),
    );
  }
}
void generate().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
