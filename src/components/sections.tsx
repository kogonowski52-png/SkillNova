import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Award, ChevronDown, Clock3 } from "lucide-react";
import { categoryById } from "@/data/categories";
import { type Offer, type OfferType } from "@/data/offers";
import { courseCountLabel, priceLabel } from "@/domain/course";
import { CourseCover } from "./course-card";
import { categoryStyle } from "./category-visual";

export function SectionIntro({
  eyebrow,
  title,
  copy,
  action,
  id,
}: {
  eyebrow?: string;
  title: string;
  copy?: string;
  action?: [string, string];
  id?: string;
}) {
  return (
    <div className="section-intro">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2 id={id}>{title}</h2>
        {copy && <p>{copy}</p>}
      </div>
      {action && (
        <Link className="text-link" href={action[1]}>
          {action[0]} <ArrowRight size={17} />
        </Link>
      )}
    </div>
  );
}

export function Accordion({
  items,
}: {
  items: ReadonlyArray<readonly [string, ReactNode]>;
}) {
  return (
    <div className="accordion">
      {items.map(([question, answer]) => (
        <details key={question}>
          <summary>
            {question}
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <div>{answer}</div>
        </details>
      ))}
    </div>
  );
}

export function OfferCard({ offer, type }: { offer: Offer; type: OfferType }) {
  const category = categoryById[offer.category];
  return (
    <article className="offer-card" style={categoryStyle(category)}>
      <div className="offer-art">
        <CourseCover art={offer.art} variant={type === "pakiety" ? 4 : 0} />
        <span className="course-status">Zapowiedź</span>
      </div>
      <div className="offer-body">
        <span className="course-category">{category.short}</span>
        <h3>
          <Link className="course-link" href={`/${type}/${offer.slug}`}>
            {offer.title}
          </Link>
        </h3>
        <p>{offer.skills.join(" · ")}</p>
        <div className="course-facts">
          <span>{courseCountLabel(offer.courses.length)}</span>
          <span>
            <Clock3 size={14} />
            {offer.hours} godz.
          </span>
          <span>{offer.level}</span>
          {type === "sciezki" && (
            <span>
              <Award size={14} />
              Certyfikat w planie
            </span>
          )}
        </div>
        <div className="course-card-bottom">
          <span>
            <small>Cena planowana</small>
            <strong>{priceLabel(offer.price)}</strong>
          </span>
          <ArrowRight aria-hidden="true" size={19} />
        </div>
      </div>
    </article>
  );
}
