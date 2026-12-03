import type { OfferType } from "@/data/offers";
import { getCatalog } from "@/lib/catalog";

export const offerTypes = {
  sciezki: {
    title: "Ścieżki zawodowe",
    description:
      "Poznaj programy łączące kilka kursów wokół jednego celu zawodowego.",
  },
  pakiety: {
    title: "Pakiety edukacyjne",
    description: "Poznaj zestawy kursów powiązanych tematycznie.",
  },
};

export async function getOfferType(value: OfferType) {
  const { paths, bundles } = await getCatalog();
  return {
    type: value,
    ...offerTypes[value],
    offers: value === "sciezki" ? paths : bundles,
  };
}
