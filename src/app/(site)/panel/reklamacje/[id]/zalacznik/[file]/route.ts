import { downloadClaimFile } from "@/lib/commerce/claim-files";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  return downloadClaimFile(id, file);
}
