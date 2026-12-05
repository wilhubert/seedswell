-- Founder updates can carry one image (pulled into scope by explicit
-- human decision): a screenshot is the strongest proof-of-work update.
-- The image renders on the seed page only.
--
-- No new storage surface: the object lives in the existing `avatars`
-- bucket as a flat file inside the uploader's own folder
-- (<uid>/post-<uuid>.<ext>), so the 0010 policies already cover it —
-- public read for the board, owner-only writes by folder — and the
-- delete-account sweep, which lists and removes the whole <uid>
-- folder, removes post images along with avatars. The column stores
-- the storage path, not a URL, so the page builds the public URL and
-- the delete flow can address the object directly.
alter table public.seed_posts
  add column if not exists image_path text;

notify pgrst, 'reload schema';
