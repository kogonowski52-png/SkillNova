"use client";
import { Download } from "lucide-react";
export function ReportDownload({
  report,
}: {
  report: Record<string, unknown>;
}) {
  return (
    <button
      className="adm-button adm-secondary"
      type="button"
      onClick={() => {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(report, null, 2)], {
            type: "application/json",
          }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = "kursavio-raport-importu.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }}
    >
      <Download size={16} /> Raport JSON
    </button>
  );
}
