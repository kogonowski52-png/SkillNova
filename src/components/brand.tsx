import Link from "next/link";

export function BrandMark() {
  return (
    <svg
      viewBox="0 0 42 42"
      width="38"
      height="38"
      aria-hidden="true"
      fill="none"
    >
      <rect width="42" height="42" rx="11" fill="currentColor" />
      <path
        d="M21 7.5c1.4 8.5 4 11.1 12.5 12.5-8.5 1.4-11.1 4-12.5 12.5C19.6 24 17 21.4 8.5 20 17 18.6 19.6 16 21 7.5Z"
        fill="#fff"
      />
      <path
        d="M31.8 7.8c.4 2.4 1 3 3.4 3.4-2.4.4-3 1-3.4 3.4-.4-2.4-1-3-3.4-3.4 2.4-.4 3-1 3.4-3.4Z"
        fill="#c8baff"
      />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="brand">
      <BrandMark />
      <span>
        Skill<span>Nova</span>
        <small>Akademia Kompetencji Online</small>
      </span>
      <span className="sr-only"> — strona główna</span>
    </Link>
  );
}
