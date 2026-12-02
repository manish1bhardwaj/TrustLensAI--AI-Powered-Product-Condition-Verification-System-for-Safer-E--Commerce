-- Photo storage in the database, for hosts whose disk is wiped on restart (e.g. Render's
-- free plan). Used when IMAGE_STORAGE=database, or IMAGE_STORAGE=auto with a DATABASE_URL.
create table if not exists image_blobs (
    key          text        primary key,          -- u<user_id>/<uuid>.<ext>, as returned by /uploads
    user_id      bigint      not null references users (id) on delete cascade,
    content_type text        not null,
    data         bytea       not null,
    created_at   timestamptz not null default now()
);
create index if not exists image_blobs_user_idx on image_blobs (user_id);
