"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LessonKey } from "@/domain/learning";
import { saveLearningNote, setLearningBookmark } from "@/lib/lms/actions";
export function RemovePersonal({
  lesson,
  revision,
}: {
  lesson: LessonKey;
  revision: number | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <>
      <button
        className="text-link"
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          try {
            const removed =
              revision === null
                ? await setLearningBookmark(lesson, false)
                : (await saveLearningNote(lesson, "", revision))?.status ===
                  "saved";
            if (removed) {
              setNotice("");
              router.refresh();
            } else
              setNotice(
                "Nie udało się usunąć wpisu. Odśwież widok i spróbuj ponownie.",
              );
          } catch {
            setNotice("Nie udało się połączyć.");
          } finally {
            setPending(false);
          }
        }}
      >
        {revision === null ? "Usuń zakładkę" : "Usuń notatkę"}
      </button>
      {notice && <small role="status">{notice}</small>}
    </>
  );
}
