-- ============================================================================
-- KURA Personal Vault — Supabase Database & Private Storage Schema
-- วิธีใช้: คัดลอกทั้งหมดไปวางใน Supabase Dashboard -> SQL Editor แล้วกด Run
-- ============================================================================

-- 1. ตารางเก็บคลังข้อมูลส่วนตัวของผู้ใช้แต่ละคน (รองรับทั้งข้อมูลปกติและเข้ารหัส AES-256-GCM)
create table if not exists public.user_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  encrypted boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- เปิด Row Level Security (ให้เจ้าของบัญชีเข้าถึงได้เฉพาะข้อมูลของตัวเอง 100%)
alter table public.user_vaults enable row level security;

drop policy if exists "Users can read own vault" on public.user_vaults;
create policy "Users can read own vault"
  on public.user_vaults
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own vault" on public.user_vaults;
create policy "Users can insert own vault"
  on public.user_vaults
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own vault" on public.user_vaults;
create policy "Users can update own vault"
  on public.user_vaults
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own vault" on public.user_vaults;
create policy "Users can delete own vault"
  on public.user_vaults
  for delete
  using (auth.uid() = user_id);

-- อัปเดต updated_at อัตโนมัติทุกครั้งที่มีการแก้ไข
create or replace function public.handle_user_vaults_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_user_vaults_updated on public.user_vaults;
create trigger on_user_vaults_updated
  before update on public.user_vaults
  for each row
  execute function public.handle_user_vaults_updated_at();

-- ============================================================================
-- 2. Private Storage Bucket สำหรับเก็บไฟล์เอกสารสำคัญ (PDF / รูปภาพ)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('kura-documents', 'kura-documents', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "Users can upload own documents" on storage.objects;
create policy "Users can upload own documents"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'kura-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can view own documents" on storage.objects;
create policy "Users can view own documents"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'kura-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own documents" on storage.objects;
create policy "Users can delete own documents"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'kura-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
