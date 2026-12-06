\set ON_ERROR_STOP on
begin read only;

-- Include every stored version, including catalogue announcements and drafts.
select c.id, c.status, c.current_version, v.version,
       coalesce(editor.workflow, '—') as editorial,
       v.lms_enabled,
       (select count(*) from public.lessons l where (l.course_id,l.version)=(c.id,v.version)) as outlined,
       (select count(*) from public.lesson_bodies l where (l.course_id,l.version)=(c.id,v.version)
         and l.lms_content is not null) as lms_lessons,
       (select count(*) from app_private.studio_jobs j where (j.course_id,j.version)=(c.id,v.version)
         and j.kind='handbook' and j.state='done' and j.output is not null) as generated_books,
       (select count(*) from public.materials m where (m.course_id,m.version)=(c.id,v.version)) as materials,
       (select count(*) from public.materials m join storage.objects o
          on o.bucket_id='kursavio-private-materials' and o.name=m.object_key
          where (m.course_id,m.version)=(c.id,v.version)) as material_objects,
       (select count(*) from app_private.question_banks b
          where (b.course_id,b.course_version)=(c.id,v.version)) as question_banks,
       (select count(*) from app_private.question_items i join app_private.question_banks b on b.id=i.bank_id
          where (b.course_id,b.course_version)=(c.id,v.version)) as questions,
       (select count(*) from app_private.project_packages p
          where (p.course_id,p.version)=(c.id,v.version)) as projects,
       (select count(*) from app_private.project_packages p join storage.objects o
          on o.bucket_id='kursavio-project-packages' and o.name='projects/'||p.id::text||'.zip'
          where (p.course_id,p.version)=(c.id,v.version)) as project_objects
from public.courses c
left join public.course_versions v on v.course_id=c.id
left join app_private.course_editorial editor on (editor.course_id,editor.version)=(c.id,v.version)
where c.id ~ '^SN-[0-9]{3}$' and c.id between 'SN-001' and 'SN-040'
order by c.id,v.version;

select b.id, b.public, count(o.id) as storage_objects
from storage.buckets b
left join storage.objects o on o.bucket_id=b.id
where b.id like 'kursavio-%'
group by b.id,b.public order by b.id;

commit;
