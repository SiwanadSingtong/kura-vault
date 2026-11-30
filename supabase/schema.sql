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

-- ============================================================================
-- 3. Backend Search RPC (Standardized Request/Response Body)
--    Request Body (p_body):
--    {
--      "scope": "passwords" | "assets" | "transactions" | "subscriptions" | "bookmarks" | "documents" | "notes",
--      "query": "keyword",
--      "filters": { "category": "all" },
--      "pagination": { "page": 1, "limit": 50 },
--      "sort": { "field": "updatedAt", "direction": "desc" }
--    }
-- ============================================================================
create or replace function public.search_user_vault(p_body jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_scope text := coalesce(p_body->>'scope', 'passwords');
  v_query text := lower(trim(coalesce(p_body->>'query', '')));
  v_category text := coalesce(p_body->'filters'->>'category', 'all');
  v_page int := greatest(1, coalesce((p_body->'pagination'->>'page')::int, 1));
  v_limit int := least(100, greatest(1, coalesce((p_body->'pagination'->>'limit')::int, 50)));
  v_offset int := (v_page - 1) * v_limit;
  v_vault record;
  v_items jsonb := '[]'::jsonb;
  v_total int := 0;
  v_paged jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    return jsonb_build_object(
      'ok', false,
      'error', jsonb_build_object('code', 'UNAUTHORIZED', 'message', 'Authentication required')
    );
  end if;

  select encrypted, payload
  into v_vault
  from public.user_vaults
  where user_id = v_uid;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'meta', jsonb_build_object(
        'scope', v_scope,
        'query', v_query,
        'total', 0,
        'page', v_page,
        'limit', v_limit,
        'source', 'supabase_rpc'
      ),
      'data', '[]'::jsonb
    );
  end if;

  -- If vault is E2EE encrypted, server cannot inspect ciphertext; client handles local search
  if v_vault.encrypted then
    return jsonb_build_object(
      'ok', true,
      'meta', jsonb_build_object(
        'scope', v_scope,
        'query', v_query,
        'total', 0,
        'page', v_page,
        'limit', v_limit,
        'encrypted', true,
        'source', 'supabase_rpc'
      ),
      'data', '[]'::jsonb
    );
  end if;

  if v_scope = 'passwords' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(v_vault.payload->'passwords', '[]'::jsonb)) as elem
    where (
      v_category = 'all'
      or v_category = 'weak'
      or elem->>'category' = v_category
    )
    and (
      v_query = ''
      or lower(coalesce(elem->>'title', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'username', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'notes', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'url', '')) like '%' || v_query || '%'
    );
  elsif v_scope = 'bookmarks' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(v_vault.payload->'bookmarks', '[]'::jsonb)) as elem
    where (
      v_category = 'all'
      or elem->>'category' = v_category
    )
    and (
      v_query = ''
      or lower(coalesce(elem->>'title', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'url', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'notes', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'tags', '')) like '%' || v_query || '%'
    );
  elsif v_scope = 'documents' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(v_vault.payload->'documents', '[]'::jsonb)) as elem
    where (
      v_category = 'all'
      or elem->>'category' = v_category
    )
    and (
      v_query = ''
      or lower(coalesce(elem->>'title', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'fileName', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'notes', '')) like '%' || v_query || '%'
    );
  elsif v_scope = 'notes' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(v_vault.payload->'notes', '[]'::jsonb)) as elem
    where (
      v_category = 'all'
      or elem->>'category' = v_category
    )
    and (
      v_query = ''
      or lower(coalesce(elem->>'title', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'content', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'quickCopyValue', '')) like '%' || v_query || '%'
    );
  elsif v_scope = 'assets' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(v_vault.payload->'assets', '[]'::jsonb)) as elem
    where (
      v_category = 'all'
      or elem->>'category' = v_category
    )
    and (
      v_query = ''
      or lower(coalesce(elem->>'name', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'institutionOrLocation', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'identifier', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'notes', '')) like '%' || v_query || '%'
    );
  elsif v_scope = 'cards' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(v_vault.payload->'cards', '[]'::jsonb)) as elem
    where (
      v_category = 'all'
      or elem->>'cardType' = v_category
    )
    and (
      v_query = ''
      or lower(coalesce(elem->>'name', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'bankName', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'last4', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'notes', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'linkedServices', '')) like '%' || v_query || '%'
    );
  elsif v_scope = 'subscriptions' then
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_items
    from jsonb_array_elements(coalesce(v_vault.payload->'subscriptions', '[]'::jsonb)) as elem
    where (
      v_query = ''
      or lower(coalesce(elem->>'name', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'paymentMethod', '')) like '%' || v_query || '%'
      or lower(coalesce(elem->>'notes', '')) like '%' || v_query || '%'
    );
  else
    v_items := '[]'::jsonb;
  end if;

  v_total := jsonb_array_length(v_items);

  select coalesce(jsonb_agg(item), '[]'::jsonb)
  into v_paged
  from (
    select item
    from jsonb_array_elements(v_items) with ordinality as t(item, ord)
    where ord > v_offset and ord <= (v_offset + v_limit)
    order by ord
  ) sub;

  return jsonb_build_object(
    'ok', true,
    'meta', jsonb_build_object(
      'scope', v_scope,
      'query', v_query,
      'total', v_total,
      'page', v_page,
      'limit', v_limit,
      'source', 'supabase_rpc'
    ),
    'data', v_paged
  );
end;
$$;
