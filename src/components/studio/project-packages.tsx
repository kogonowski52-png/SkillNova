import { Card, Empty, Table } from "@/components/admin/ui";
import { Drawer, Field } from "@/components/admin/forms";
import { listProjectPackages } from "@/lib/projects/server";

const uploadAction = "/administracja/projekty/plik";
const labels = {
  reserved: "Oczekuje na zapis",
  validated: "Do niezależnej recenzji",
  approved: "Zatwierdzona",
  retired: "Wycofana",
} as const;

export async function StudioProjectPackages({
  id,
  version,
  reviewer,
  state,
}: {
  id: string;
  version: string;
  reviewer: boolean;
  state: string;
}) {
  const rows = await listProjectPackages({ target: id, edition: version });
  const scope = (
    <>
      <input type="hidden" name="course" value={id} />
      <input type="hidden" name="version" value={version} />
    </>
  );
  const notice =
    state === "upload"
      ? "Przyjęto prywatną paczkę. Przed udostępnieniem potrzebna jest niezależna recenzja."
      : state === "approve"
        ? "Zatwierdzono sumę paczki. Dostęp kursanta nadal zależy od stanu kursu i uprawnień."
        : state === "retire"
          ? "Wycofano paczkę projektową."
          : "";
  return (
    <Card
      title="Paczki projektowe"
      description="Prywatne paczki z kodem, grafiką, dokumentami lub wideo. Są przypisane do lekcji i wydania, wymagają MFA i niezależnej recenzji."
    >
      {notice && <p role="status">{notice}</p>}
      <Drawer title="Dodaj paczkę projektową" button="Dodaj ZIP z projektem">
        <form
          action={uploadAction}
          method="post"
          encType="multipart/form-data"
          className="adm-form"
        >
          {scope}
          <input type="hidden" name="intent" value="upload" />
          <Field
            label="Numer modułu"
            name="module"
            type="number"
            min={1}
            required
          />
          <Field
            label="Numer lekcji w module"
            name="lesson"
            type="number"
            min={1}
            required
          />
          <label className="adm-field adm-span">
            <span>Paczka projektu ZIP</span>
            <input
              name="file"
              type="file"
              accept=".zip,application/zip"
              required
            />
            <small>
              Maksymalnie 12 MiB. Użyj prostych nazw bez spacji i dołącz
              README.md.
            </small>
          </label>
          <button type="submit" className="adm-button">
            Sprawdź i zapisz prywatnie
          </button>
        </form>
      </Drawer>
      {!rows.length ? (
        <Empty>Brak paczek przypisanych do tego wydania.</Empty>
      ) : (
        <Table
          caption="Paczki wydania"
          rows={rows}
          keyOf={(row) => row.id}
          columns={[
            {
              title: "Paczka",
              cell: (row) =>
                row.state === "validated" || row.state === "approved" ? (
                  <a href={"/projekty/" + row.id} download>
                    {row.file_name}
                  </a>
                ) : (
                  row.file_name
                ),
            },
            {
              title: "Lekcja",
              cell: (row) => `${row.module_position}.${row.lesson_position}`,
            },
            { title: "Stan", cell: (row) => labels[row.state] },
            {
              title: "SHA-256",
              cell: (row) => (
                <code style={{ overflowWrap: "anywhere" }}>{row.sha256}</code>
              ),
            },
            {
              title: "Decyzja",
              cell: (row) =>
                reviewer && row.state !== "retired" ? (
                  <form
                    action={uploadAction}
                    method="post"
                    encType="multipart/form-data"
                  >
                    {scope}
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="digest" value={row.sha256} />
                    {row.state === "validated" && !row.own && (
                      <>
                        <label>
                          <input type="checkbox" name="reviewed" value="yes" />{" "}
                          Potwierdzam przegląd tej sumy, zawartości i praw
                        </label>
                        <button
                          name="intent"
                          value="approve"
                          className="adm-button"
                        >
                          Zatwierdź paczkę
                        </button>
                      </>
                    )}
                    <button name="intent" value="retire" className="adm-button">
                      Wycofaj paczkę
                    </button>
                  </form>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      )}
    </Card>
  );
}
