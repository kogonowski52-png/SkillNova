-- An object must carry the known envelope even when missing JSON fields produce SQL NULL.
alter table public.lesson_bodies add constraint lms_envelope_required
  check (lms_content is null or coalesce(
    lms_content->'version' = '1'::jsonb
    and jsonb_typeof(lms_content->'goals') = 'array'
    and jsonb_array_length(lms_content->'goals') between 1 and 8
    and jsonb_typeof(lms_content->'blocks') = 'array', false));
