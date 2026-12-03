import Image from "next/image";
import Link from "next/link";
import { brand } from "@/data/brand";

export function BrandMark() {
  return (
    <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="var(--brand-mark, #5544d8)" />
      <path
        d="M12 12h5.5v13.8l14-13.8h7.1L23.1 27.1l15 9h-10L17.5 29.8v6.3H12z"
        fill="#fff"
      />
      <path d="m31 25.6 6.7-6.5V26l-2.5 2.4z" fill="#ffc6ae" />
    </svg>
  );
}

export function Brand({
  dark = false,
  name = brand.name,
  logo,
}: {
  dark?: boolean;
  name?: string;
  logo?: string;
}) {
  return (
    <Link href="/" className={dark ? "brand brand-dark" : "brand"}>
      {logo ? (
        <Image src={logo} alt="" width={40} height={40} />
      ) : (
        <BrandMark />
      )}
      <span>
        {name}
        <small>{brand.subtitle}</small>
      </span>
      <span className="sr-only"> — strona główna</span>
    </Link>
  );
}
