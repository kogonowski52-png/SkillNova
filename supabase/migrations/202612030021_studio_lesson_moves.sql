-- Lesson URLs and material IDs remain stable as the program's physical coordinates change.
alter table public.lessons add column studio_id uuid not null default gen_random_uuid() unique;

alter table public.lesson_bodies
  drop constraint lesson_bodies_course_id_version_module_position_position_fkey,
  add constraint lesson_bodies_studio_position_fk
    foreign key (course_id,version,module_position,position) references public.lessons
    on delete cascade on update cascade;

alter table public.materials
  drop constraint materials_course_id_version_module_position_lesson_positio_fkey,
  add constraint studio_material_lesson_position_fk
    foreign key (course_id,version,module_position,lesson_position) references public.lessons on update cascade;

alter table app_private.media_uploads
  drop constraint media_uploads_course_id_version_module_position_lesson_pos_fkey,
  add constraint studio_media_lesson_position_fk
    foreign key (course_id,version,module_position,lesson_position) references public.lessons on update cascade;

alter table app_private.studio_lesson_history
  drop constraint studio_lesson_history_course_id_version_module_position_po_fkey,
  add constraint studio_history_lesson_position_fk
    foreign key (course_id,version,module_position,position) references public.lessons
    on delete cascade on update cascade;

alter table app_private.studio_review_notes
  drop constraint studio_review_notes_course_id_version_module_position_posi_fkey,
  add constraint studio_review_note_lesson_position_fk
    foreign key (course_id,version,module_position,position) references public.lessons
    on delete cascade on update cascade;

create or replace function app_private.preserve_lms_slot() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.studio_id is distinct from old.studio_id then
    raise exception 'create_new_course_version' using errcode='23514';
  end if;
  if old.lms_slug is not null and
    (new.course_id,new.version,new.module_position,new.position,new.lms_slug) is distinct from
    (old.course_id,old.version,old.module_position,old.position,old.lms_slug) then
    if current_setting('kursavio.studio_relocating_lesson',true) is not distinct from old.studio_id::text
      and (new.course_id,new.version,new.lms_slug)=(old.course_id,old.version,old.lms_slug)
      and new.lms_published=old.lms_published
      and exists(select 1 from public.course_versions v
        where (v.course_id,v.version)=(old.course_id,old.version) and not v.lms_enabled) then
      return new;
    end if;
    raise exception 'create_new_course_version' using errcode='23514';
  end if;
  return new;
end $$;

create function public.studio_move_lesson(target text, edition text, lesson_slug text, destination integer, expected integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare selected public.lessons; available_slot integer; slot_order integer; revision_now integer;
begin
  perform app_private.admin_need('author');
  perform app_private.studio_lock_draft(target,edition);
  select v.studio_revision into revision_now from public.course_versions v
    where (v.course_id,v.version)=(studio_move_lesson.target,studio_move_lesson.edition);
  if expected is distinct from revision_now then raise exception 'admin_conflict' using errcode='PT409'; end if;

  select * into selected from public.lessons l where (l.course_id,l.version,l.lms_slug)=
    (studio_move_lesson.target,studio_move_lesson.edition,studio_move_lesson.lesson_slug) for update;
  if not found or not exists(select 1 from public.modules m where (m.course_id,m.version,m.position)=
    (studio_move_lesson.target,studio_move_lesson.edition,studio_move_lesson.destination)) then
    raise exception 'admin_missing';
  end if;
  if exists(select 1 from public.course_versions v
    where (v.course_id,v.version)=(selected.course_id,selected.version) and v.lms_enabled) then
    raise exception 'admin_create_version';
  end if;
  if selected.module_position=destination then return jsonb_build_object('course_revision',revision_now,'lesson_id',selected.studio_id); end if;

  -- A lesson-level assessment has objectives assigned to its current module. It must
  -- be addressed in the assessment editor before that lesson changes modules.
  if exists(select 1 from app_private.assessments a
    where (a.course_id,a.course_version,a.module_position,a.lesson_position)=
      (studio_move_lesson.target,studio_move_lesson.edition,selected.module_position,selected.position)) then
    raise exception 'studio_move_assessment' using errcode='23514';
  end if;

  select min(i) into available_slot from generate_series(1,120) i where not exists(
    select 1 from public.lessons l where (l.course_id,l.version,l.module_position,l.position)=
      (studio_move_lesson.target,studio_move_lesson.edition,studio_move_lesson.destination,i)
  );
  if available_slot is null then raise exception 'studio_move_module_full' using errcode='23514'; end if;

  with ordered as (
    select l.studio_id,row_number() over(order by coalesce(l.studio_order,l.position),l.position)::integer as ordinal
    from public.lessons l where (l.course_id,l.version,l.module_position)=
      (studio_move_lesson.target,studio_move_lesson.edition,studio_move_lesson.destination)
  )
  update public.lessons l set studio_order=o.ordinal from ordered o where l.studio_id=o.studio_id;
  select count(*)+1 into slot_order from public.lessons l where (l.course_id,l.version,l.module_position)=
    (studio_move_lesson.target,studio_move_lesson.edition,studio_move_lesson.destination);
  perform set_config('kursavio.studio_relocating_lesson',selected.studio_id::text,true);
  update public.lessons l set module_position=studio_move_lesson.destination,position=available_slot,studio_order=slot_order
  where l.studio_id=selected.studio_id;
  perform set_config('kursavio.studio_relocating_lesson','',true);

  revision_now:=app_private.studio_touch(target,edition);
  perform app_private.admin_audit_event('studio_lesson_moved',target,jsonb_build_object(
    'version',edition,'lesson',lesson_slug,'from',selected.module_position,'to',destination
  ));
  return jsonb_build_object('course_revision',revision_now,'lesson_id',selected.studio_id);
end $$;

revoke all on function public.studio_move_lesson(text,text,text,integer,integer) from public,anon;
grant execute on function public.studio_move_lesson(text,text,text,integer,integer) to authenticated;
