import { pilots as learningPilots } from "../lms/pilots";
import { assessmentPilots } from "./pilots";
import { bankStatements, sql, values } from "./import-bank";

const origin = process.env.KURSAVIO_AUTH_ORIGIN ?? "http://127.0.0.1:3100";
if (
  process.env.KURSAVIO_TEST_ASSESSMENTS !== "true" ||
  !/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(origin)
)
  throw new Error("Kursy pilotażowe są przeznaczone do lokalnych testów.");
const statements = [
  `begin;
set local standard_conforming_strings=on;
do $$ begin
  if current_setting('kursavio.fixture_target',true) is distinct from 'disposable-local' then
    raise exception 'Expected a disposable local database';
  end if;
end $$;
insert into app_private.certificate_issuers(id,public_name,details,verification_origin,approved_at,active,test_only)
values('local-example','Kursavio · wystawca testowy','Przykładowy dokument. Dane wystawcy służą wyłącznie testom.',${sql(origin)},now(),true,true)
on conflict(id) do nothing;`,
];
for (const pilot of assessmentPilots) {
  const version = pilot.version;
  const program = learningPilots.find((item) => item.id === pilot.course);
  if (!program)
    throw new Error("Brak kursu odpowiadającego bankowi pilotażowemu.");
  const estimated = program.modules
    .flatMap((item) => item.lessons)
    .reduce((sum, item) => sum + item.minutes, 0);
  for (const [index, bank] of [pilot.exam, ...pilot.quizzes].entries()) {
    statements.push(...bankStatements(bank));
    const bankId = `(select id from app_private.question_banks where (course_id,course_version,title)=(${values(pilot.course, version, bank.title)}))`;
    const final = index === 0;
    const slug = final ? "egzamin-koncowy" : `quiz-modul-${index}`;
    const title = final ? "Egzamin końcowy" : `Quiz · moduł ${index}`;
    statements.push(`insert into app_private.assessments(course_id,course_version,bank_id,slug,edition,current,kind,title,summary,module_position,
      question_count,pass_percent,time_minutes,cooldown_minutes,module_minimums,requires_lessons,required_quiz,reveal_answers,grants_certificate,certificate_score)
      values(${values(pilot.course, version)},${bankId},${values(
        slug,
        1,
        true,
        final ? "final" : "module",
        title,
        final
          ? "Sprawdź umiejętności z trzech modułów. Zestaw łączy pytania pojęciowe i praktyczne zadania związane z kursem."
          : "Sprawdź, co zapamiętałeś z modułu. Po zakończeniu zobaczysz odpowiedzi i wyjaśnienia.",
        final ? null : index,
        final ? 15 : 3,
        final ? 80 : 66,
        final ? 25 : null,
        final ? 1 : 0,
        final ? '{"1":5,"2":5,"3":5}' : "{}",
        final,
        !final,
        !final,
        final,
        final,
      )})
      on conflict(course_id,course_version,slug,edition) do nothing;`);
    statements.push(`insert into app_private.assessment_question_pool(assessment_id,question_id,question_edition)
      select a.id,q.id,v.edition from app_private.assessments a join app_private.question_items q on q.bank_id=a.bank_id
      join app_private.question_editions v on v.question_id=q.id and v.edition=1
      where (a.course_id,a.course_version,a.slug,a.edition)=(${values(pilot.course, version, slug, 1)})
      on conflict(assessment_id,question_id) do nothing;`);
  }
  statements.push(`insert into app_private.certificate_programs(course_id,course_version,template_id,competencies,estimated_minutes)
    values(${values(pilot.course, version, "course-v1")},array[${pilot.competencies.map(sql).join(",")}],${estimated})
    on conflict(course_id,course_version) do nothing;`);
}
process.stdout.write(statements.join("\n") + "\ncommit;\n");
