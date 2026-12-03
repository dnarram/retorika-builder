-- 0006 — the files bucket, and the policies that make it the owner's own.
--
-- Planned for sprint 43 día 5 (ADR 0089 named it as what it did not decide; ADR 0091 decides the
-- feature on día 6): a button may lead to a PDF of the site — a menu, a price list — and the PDF has
-- to travel with the account like a photograph or a font, or a site opened on another computer would
-- name a file nobody can send and its download would be refused. The `fotos` bucket admits images
-- only (0003, 0005) and the `fuentes` one faces and licences (0004); a bucket per kind keeps each
-- policy readable alone and each cap one number.
--
-- EVERYTHING 0003 SAYS ABOUT FILES STILL HOLDS, and is not repeated here at length: a bucket rather
-- than a `bytea` column because of the free plan's two pools; files are not rows, so the account
-- purge asks the Storage API to remove them before it ends the account (`packages/db/src/deletion.ts`
-- empties `fotos`, `fuentes` and now `archivos`, in that order); and a `pg_dump` does not contain it.
--
-- WHAT THIS FILE ASSUMES EXISTS: `storage.buckets`, `storage.objects` and
-- `storage.foldername(text)`, Supabase's, reproduced for the tests by `test/bootstrap.ts`.

-- ---------------------------------------------------------------------------------------------
-- The bucket.
-- ---------------------------------------------------------------------------------------------
--
-- `public => false`, for 0003's reason: a published site never reads from here (ADR 0001 — the ZIP
-- carries the PDF beside the page), so the only reader is the editor with the owner's session.
--
-- `file_size_limit` is 5 MiB, the same number as `MAX_FILE_BYTES` in
-- `apps/editor/src/editor/fileBytes.ts` (David's answer 6a, 2 December 2026: a menu with photographs
-- fits). The editor refuses above it before reading, `/api/download` refuses a file part above it,
-- and this refuses to store it: a file that could be stored and then not bundled would be a save that
-- lied, so `apps/editor/test/fileCaps.test.ts` reads this file and asserts the three are one number.
--
-- `allowed_mime_types` is one type. **The content type every upload declares comes from the bytes**
-- (`%PDF-`), never from `File.type`, as for the fonts; `fileCaps.test.ts` ties this list to what the
-- editor types a stored file as.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'archivos',
  'archivos',
  false,
  5242880,
  array['application/pdf']
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------------------------
-- Row-level security on the objects.
-- ---------------------------------------------------------------------------------------------
--
-- The object's name is `<owner uuid>/<site uuid>/<file>`, where `<file>` is the name the editor
-- mints — `archivo-<id>.pdf` — so ownership is the first path segment exactly as for a photograph
-- and a font, and each policy is 0004's with the bucket changed. Copied rather than widened to
-- `bucket_id in (...)`, for 0004's reason: a policy per bucket can be dropped, tightened or read
-- without reasoning about the others, and the pg suite runs the same cases over all three.
--
-- Four verbs. `update` is what `upsert: true` needs when a file whose upload half-landed is sent
-- again; `delete` is what the reconciliation after an accepted save needs when a file is taken out of
-- the document.
--
-- No policy for `anon`.

create policy archivos_select_own on storage.objects
  for select using (
    bucket_id = 'archivos' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy archivos_insert_own on storage.objects
  for insert with check (
    bucket_id = 'archivos' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy archivos_update_own on storage.objects
  for update using (
    bucket_id = 'archivos' and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'archivos' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy archivos_delete_own on storage.objects
  for delete using (
    bucket_id = 'archivos' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- The grants 0003 wrote already cover `storage.objects` for every bucket. Nothing to add.
