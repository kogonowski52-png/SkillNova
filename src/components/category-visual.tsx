import type { CSSProperties } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CodeXml,
  Compass,
  Megaphone,
  PenTool,
  Sheet,
  ShoppingBag,
  Sparkles,
  Sprout,
} from "lucide-react";
import { type Category } from "@/data/categories";

const icons = {
  sparkles: Sparkles,
  sheet: Sheet,
  pen: PenTool,
  megaphone: Megaphone,
  bag: ShoppingBag,
  briefcase: BriefcaseBusiness,
  code: CodeXml,
  chart: ChartNoAxesCombined,
  growth: Sprout,
  compass: Compass,
};

export function categoryStyle(category: Category) {
  return {
    "--category": category.color,
    "--tint": category.tint,
  } as CSSProperties;
}

export function CategoryIcon({
  category,
  size = 21,
}: {
  category: Category;
  size?: number;
}) {
  const Icon = icons[category.icon];
  return <Icon size={size} strokeWidth={1.85} aria-hidden="true" />;
}

export function CategoryTile({
  category,
  count,
}: {
  category: Category;
  count: number;
}) {
  return (
    <a
      className="category-tile"
      style={categoryStyle(category)}
      href={`/kategorie/${category.id}`}
    >
      <span className="category-tile-top">
        <span className="category-icon">
          <CategoryIcon category={category} />
        </span>
        <ArrowUpRight size={17} aria-hidden="true" />
      </span>
      <strong>{category.short}</strong>
      <span className="category-desc">{category.description}</span>
      <span className="category-count">{count} planowanych kursów</span>
      <span
        className={`category-motif motif-${category.icon}`}
        aria-hidden="true"
      />
    </a>
  );
}
