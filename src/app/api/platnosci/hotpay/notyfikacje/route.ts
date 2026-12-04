export function POST() {
  // The externally accessible route remains closed until the operator contract is verified.
  return new Response(null, {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}
