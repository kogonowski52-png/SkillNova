import { bundles, paths, type OfferType } from "@/data/offers";

export const offerTypes = {
  sciezki: {
    title: "Ścieżki zawodowe",
    description:
      "Poznaj programy łączące kilka kursów wokół jednego celu zawodowego.",
    offers: paths,
  },
  pakiety: {
    title: "Pakiety edukacyjne",
    description: "Poznaj zestawy kursów powiązanych tematycznie.",
    offers: bundles,
  },
};

export function getOfferType(value: OfferType) {
  return { type: value, ...offerTypes[value] };
}
