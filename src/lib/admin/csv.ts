export function csvCell(value: unknown) {
  const clean = String(value ?? "")
    .replaceAll("\0", "")
    .replace(/\r\n?/g, "\n");
  const escaped = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(clean)
    ? "'" + clean
    : clean;
  return '"' + escaped.replaceAll('"', '""') + '"';
}
