import { notFound } from "next/navigation";
import { ExamPlayer } from "@/components/assessment/player";
import { ExamResult } from "@/components/assessment/result";
import { ExamShell } from "@/components/assessment/shell";
import { requireAccount } from "@/lib/auth/session";
import { getAttempt, getCertificateStatus } from "@/lib/assessment/server";

export default async function AttemptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { profile } = await requireAccount(`/podejscia/${id}`);
  const attempt = await getAttempt(id);
  if (!attempt) notFound();
  const certificate =
    attempt.state === "passed" && attempt.rules.certificate
      ? await getCertificateStatus(id)
      : null;
  return (
    <ExamShell
      title={attempt.rules.title}
      back={`/nauka/${attempt.rules.course}`}
    >
      {attempt.state === "open" ? (
        <ExamPlayer key={attempt.id} attempt={attempt} />
      ) : (
        <ExamResult
          attempt={attempt}
          certificate={certificate}
          name={{ first: profile.first_name, last: profile.last_name ?? "" }}
        />
      )}
    </ExamShell>
  );
}
