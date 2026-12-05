import { PreferencePage } from "@/components/marketing/preferences";
import { commerceMetadata } from "@/lib/commerce/server";
export const metadata = {
  ...commerceMetadata,
  referrer: "no-referrer" as const,
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <PreferencePage mode="preferences" token={(await searchParams).token} />
  );
}
