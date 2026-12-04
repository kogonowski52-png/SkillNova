import { notFound } from "next/navigation";
import { AdminOfferEditor } from "@/components/offers/admin-offers";
import { CourseDetails } from "@/components/admin/catalog";
import { Bank, Exam, Question } from "@/components/admin/academy";
import { Customer, SupportCase } from "@/components/admin/customers";
import { BlogEntry } from "@/components/admin/website";
import type { Query } from "@/lib/admin/data";

export default async function AdminRecord({
  params,
  searchParams,
}: {
  params: Promise<{ section: string; id: string }>;
  searchParams: Promise<Query>;
}) {
  const [{ section, id }, query] = await Promise.all([params, searchParams]);
  switch (section) {
    case "pakiety":
    case "sciezki":
      return <AdminOfferEditor section={section} id={id} query={query} />;
    case "kursy":
      return <CourseDetails id={id} query={query} />;
    case "banki-pytan":
      return <Bank id={id} query={query} />;
    case "pytania":
      return <Question id={id} query={query} />;
    case "egzaminy":
      return <Exam id={id} query={query} />;
    case "uzytkownicy":
      return <Customer id={id} />;
    case "zgloszenia":
      return <SupportCase id={id} />;
    case "blog":
      return <BlogEntry id={id} query={query} />;
    default:
      notFound();
  }
}
