import { Card, PageTitle } from "@/components/admin/ui";
import { MaterialBuilder } from "@/components/studio/material-builder";
import { need } from "@/lib/admin/data";

export default async function StudioMaterialsTools() {
  await need("author");
  return (
    <>
      <PageTitle
        title="Generatory materiałów"
        kicker="Kursavio Studio"
        description="Przygotuj skoroszyty, dane CSV, instrukcje i slajdy z jednej specyfikacji."
      />
      <Card
        title="Paczka plików"
        description="Uzupełnij wybrane sekcje JSON. Zostaw tylko formaty, które chcesz pobrać."
      >
        <div className="adm-card-body">
          <MaterialBuilder />
        </div>
      </Card>
    </>
  );
}
