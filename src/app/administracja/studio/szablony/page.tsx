import { Badge, Card, PageTitle, Table } from "@/components/admin/ui";
import { list, str } from "@/lib/admin/data";
import {
  blockTypes,
  courseTemplates,
  lessonTemplates,
} from "@/domain/studio/blocks";
import { studioRead } from "@/lib/studio/data";
import { Drawer, Field, Area, Hidden } from "@/components/admin/forms";
import { StudioForm } from "@/components/studio/editor";

export default async function Templates() {
  const response = await studioRead("templates");
  return (
    <>
      <PageTitle
        title="Szablony"
        kicker="Kursavio Studio"
        description="Struktury kursów i lekcji, które możesz uzupełnić własną treścią."
        action={
          <Drawer title="Własny szablon kursu" button="Dodaj szablon">
            <StudioForm mode="template">
              <Hidden values={{ kind: "course" }} />
              <Field name="title" label="Nazwa szablonu" required />
              <Area
                label="Moduły jako tablica JSON"
                name="content"
                value={'["Wprowadzenie","Praktyka","Projekt"]'}
                required
              />
            </StudioForm>
          </Drawer>
        }
      />
      <div className="studio-template-grid">
        {courseTemplates.map(([key, title, modules]) => (
          <Card key={key} title={title}>
            <div className="adm-card-body">
              <Badge status="ready">Kurs</Badge>
              <ol>
                {modules.map((module) => (
                  <li key={module}>{module}</li>
                ))}
              </ol>
            </div>
          </Card>
        ))}
        {lessonTemplates.map(([key, title, blocks]) => (
          <Card key={key} title={title}>
            <div className="adm-card-body">
              <Badge status="review">Lekcja</Badge>
              <ul>
                {blocks.map((type) => (
                  <li key={type}>{blockTypes[type][0]}</li>
                ))}
              </ul>
            </div>
          </Card>
        ))}
      </div>
      {list(response.data).length > 0 && (
        <Card title="Własne szablony">
          <Table
            rows={list(response.data)}
            caption="Szablony własne"
            keyOf={(row) => str(row.id)}
            columns={[
              { title: "Nazwa", cell: (row) => str(row.name) },
              {
                title: "Rodzaj",
                cell: (row) => (row.kind === "course" ? "Kurs" : "Lekcja"),
              },
            ]}
          />
        </Card>
      )}
    </>
  );
}
