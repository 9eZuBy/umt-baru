-- Jalankan SEKALI di Supabase > SQL Editor.
create table public.members (
  id uuid primary key references auth.users on delete cascade,
  nama text,
  paket text,
  aktif_sampai timestamptz
);
alter table public.members enable row level security;
grant select on public.members to authenticated;
create policy "lihat data sendiri" on public.members
  for select to authenticated using (auth.uid() = id);

create function public.buat_anggota() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (id, nama)
  values (new.id, new.raw_user_meta_data->>'nama');
  return new;
end $$;
create trigger saat_daftar after insert on auth.users
  for each row execute function public.buat_anggota();

-- Bucket privat untuk materi PRO
insert into storage.buckets (id, name, public) values ('materi-pro', 'materi-pro', false);
create policy "anggota aktif baca materi" on storage.objects
  for select to authenticated using (
    bucket_id = 'materi-pro' and exists (
      select 1 from public.members m
      where m.id = auth.uid() and m.aktif_sampai > now()
    )
  );
