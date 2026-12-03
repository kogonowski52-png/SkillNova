import Image from "next/image";
import {
  ArrowDownToLine,
  BookOpen,
  Check,
  ChevronRight,
  CircleAlert,
  Lightbulb,
  TriangleAlert,
} from "lucide-react";
import type { LearningMaterial, LessonBlock } from "@/domain/learning";
import { CopyText, Exercise } from "./exercises";
import { PromptWorkshop, Spreadsheet } from "./simulators";

export const resourceUrl = (id: string, preview = false, studio = false) =>
  (studio ? '/administracja/materialy/pobierz/' : '/materialy/') + id + (preview ? '?podglad=1' : '');

function Inline({ text }: { text: string }) {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={index}>{part.slice(2, -2)}</strong>
      ) : part.startsWith("`") && part.endsWith("`") ? (
        <code key={index}>{part.slice(1, -1)}</code>
      ) : (
        part
      ),
    );
}

function Figure({
  source,
  alt,
  caption,
  materials,
  studio = false,
}: {
  source: string;
  alt: string;
  caption?: string;
  materials: LearningMaterial[];
  studio?: boolean;
}) {
  if (
    !source.startsWith("/") &&
    !materials.some(
      (file) => file.id === source && file.mime.startsWith("image/"),
    )
  )
    return null;
  const url = source.startsWith("/") ? source : resourceUrl(source, true, studio);
  return (
    <figure className="lms-figure">
      <Image
        unoptimized={!source.startsWith("/")}
        src={url}
        alt={alt}
        width={760}
        height={390}
        sizes="(max-width: 760px) 100vw, 760px"
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

function FileLink({ file, studio }: { file?: LearningMaterial; studio?: boolean }) {
  if (!file) return null;
  return (
    <a className="lms-file-link" href={resourceUrl(file.id,false,studio)}>
      <ArrowDownToLine size={19} />{" "}
      <span>
        {file.name}{" "}
        <small>
          {new Intl.NumberFormat("pl-PL").format(Math.ceil(file.bytes / 1024))}{" "}
          kB
        </small>
      </span>
    </a>
  );
}

function Block({
  block,
  index,
  materials,
  studio = false,
}: {
  block: LessonBlock;
  index: number;
  materials: LearningMaterial[];
  studio?: boolean;
}) {
  const file = (id: string) => materials.find((value) => value.id === id);
  switch (block.type) {
    case "heading": {
      const Heading = block.level === 3 ? "h3" : "h2";
      return <Heading id={`sekcja-${index}`}>{block.text}</Heading>;
    }
    case "paragraph":
      return (
        <p className="lms-paragraph">
          <Inline text={block.text} />
        </p>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List className="lms-normal-list">
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline text={item} />
            </li>
          ))}
        </List>
      );
    }
    case "illustration":
    case "screenshot":
      return <Figure {...block} materials={materials} studio={studio} />;
    case "gallery":
      return (
        <div className="lms-gallery">
          {block.images.map((image, i) => (
            <Figure key={i} {...image} materials={materials} studio={studio} />
          ))}
        </div>
      );
    case "quote":
      return (
        <figure className="lms-quote">
          <blockquote>{block.text}</blockquote>
          {block.author && <figcaption>{block.author}</figcaption>}
        </figure>
      );
    case "definition":
    case "concept":
      return (
        <dl className={`lms-concept ${block.type}`}>
          <dt>{block.term}</dt>
          <dd>
            <Inline text={block.text} />
          </dd>
        </dl>
      );
    case "tip":
    case "warning":
    case "important": {
      const Icon =
        block.type === "tip"
          ? Lightbulb
          : block.type === "warning"
            ? TriangleAlert
            : CircleAlert;
      return (
        <aside className={`lms-callout ${block.type}`}>
          <Icon size={20} />
          <div>
            <strong>
              {block.title ??
                (block.type === "tip"
                  ? "Wskazówka"
                  : block.type === "warning"
                    ? "Uwaga"
                    : "Ważne")}
            </strong>
            <p>
              <Inline text={block.text} />
            </p>
          </div>
        </aside>
      );
    }
    case "steps":
      return (
        <ol className="lms-steps">
          {block.items.map((item, i) => (
            <li key={i}>
              <span>{i + 1}</span>
              <div>
                <Inline text={item} />
              </div>
            </li>
          ))}
        </ol>
      );
    case "summary":
    case "mistakes":
    case "checklist":
      return (
        <section className={`lms-list-panel ${block.type}`}>
          <h3>
            {block.type === "summary"
              ? "Zapamiętaj"
              : block.type === "mistakes"
                ? "Najczęstsze błędy"
                : "Checklista"}
          </h3>
          <ul>
            {block.items.map((item, i) => (
              <li key={i}>
                {block.type === "checklist" ? (
                  <label>
                    <input type="checkbox" />
                    <Inline text={item} />
                  </label>
                ) : (
                  <>
                    {block.type === "summary" ? (
                      <Check size={16} />
                    ) : (
                      <TriangleAlert size={16} />
                    )}{" "}
                    <span>
                      <Inline text={item} />
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      );
    case "table":
      return (
        <div
          className="lms-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={block.caption}
        >
          <table className="lms-data-table">
            <caption>{block.caption}</caption>
            <thead>
              <tr>
                {block.columns.map((column, i) => (
                  <th scope="col" key={i}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "chart": {
      const largest = Math.max(1, ...block.values.map(({ value }) => value));
      return (
        <figure className="lms-chart">
          <figcaption>{block.title}</figcaption>
          <ul>
            {block.values.map(({ label, value }, i) => (
              <li key={i}>
                <span>{label}</span>
                <div aria-hidden="true">
                  <i style={{ width: `${(value / largest) * 100}%` }} />
                </div>
                <strong>
                  {new Intl.NumberFormat("pl-PL").format(value)} {block.unit}
                </strong>
              </li>
            ))}
          </ul>
        </figure>
      );
    }
    case "diagram":
      return (
        <figure className="lms-diagram">
          <figcaption>{block.title}</figcaption>
          <ol>
            {block.nodes.map((node, i) => (
              <li key={i}>
                <span>{node}</span>
                {i < block.nodes.length - 1 && (
                  <ChevronRight size={17} aria-hidden="true" />
                )}
              </li>
            ))}
          </ol>
        </figure>
      );
    case "flashcard":
    case "reveal":
    case "solution":
      return (
        <details className={`lms-reveal ${block.type}`}>
          <summary>
            {block.type === "flashcard" ? block.front : block.title}
            <small>
              {block.type === "flashcard" ? "Odkryj fiszkę" : "Pokaż treść"}
            </small>
          </summary>
          <p className="lms-paragraph">
            <Inline
              text={block.type === "flashcard" ? block.back : block.text}
            />
          </p>
        </details>
      );
    case "compare":
      return (
        <div className="lms-compare">
          <section>
            <h3>{block.leftTitle}</h3>
            <p>
              <Inline text={block.left} />
            </p>
          </section>
          <section>
            <h3>{block.rightTitle}</h3>
            <p>
              <Inline text={block.right} />
            </p>
          </section>
        </div>
      );
    case "example":
    case "task":
      return (
        <section className={`lms-example ${block.type}`}>
          <div className="lms-component-label">
            <BookOpen size={16} />
            {block.type === "task" ? "Zadanie praktyczne" : "Przykład"}
          </div>
          <h3>{block.title}</h3>
          <p className="lms-paragraph">
            <Inline text={block.text} />
          </p>
          {block.type === "task" && block.material && (
            <FileLink file={file(block.material)} studio={studio} />
          )}
        </section>
      );
    case "code":
    case "formula":
    case "prompt":
      return (
        <section className="lms-code">
          <div className="lms-component-label">
            {block.type === "code"
              ? block.language
              : block.type === "formula"
                ? "Formuła Excel"
                : block.title}
          </div>
          <pre tabIndex={0}>
            <code>{block.text}</code>
          </pre>
          <CopyText value={block.text} />
        </section>
      );
    case "download":
      return <FileLink file={file(block.material)} studio={studio} />;
    case "audio":
    case "video": {
      const selected = file(block.material);
      if (
        !selected ||
        selected.mime !== (block.type === "audio" ? "audio/mpeg" : "video/mp4")
      )
        return null;
      const Media = block.type === "audio" ? "audio" : "video";
      return (
        <figure className="lms-media">
          <figcaption>{block.title}</figcaption>
          <Media
            controls
            preload="none"
            src={resourceUrl(selected.id, true, studio)}
            aria-label={block.title}
          />
          <details>
            <summary>Transkrypcja</summary>
            <p className="lms-paragraph">{block.transcript}</p>
          </details>
        </figure>
      );
    }
    case "exercise":
      return <Exercise data={block.exercise} />;
    case "simulator":
      return block.name === "spreadsheet" ? (
        <Spreadsheet />
      ) : (
        <PromptWorkshop />
      );
  }
}

export function LessonBlocks({
  blocks,
  materials,
  studio = false,
}: {
  blocks: LessonBlock[];
  materials: LearningMaterial[];
  studio?: boolean;
}) {
  return blocks.map((block, index) => (
    <Block key={index} block={block} index={index} materials={materials} studio={studio} />
  ));
}
