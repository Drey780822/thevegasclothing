-- THEVEGASCLOTHING core schema. Apply with `supabase db push` to a new project.
-- All payments, role changes and sensitive checkout mutations stay server-side.
create extension if not exists pgcrypto;

create type public.app_role as enum ('customer', 'admin');
create type public.deposit_type as enum ('fixed', 'percentage', 'full');
create type public.order_stage as enum ('new', 'deposit_required', 'deposit_verified', 'production', 'ready', 'completed', 'cancelled');
create type public.payment_stage as enum ('pending', 'submitted_for_review', 'verified', 'failed', 'refunded');
create type public.custom_request_stage as enum ('pending_review', 'quotation_issued', 'customer_approved', 'deposit_required', 'deposit_verified', 'production', 'rejected', 'completed');
create type public.payment_method as enum ('payfast', 'eft', 'whatsapp_assisted');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now()
);

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('avant-garde', 'graphic-street-wear', 'silhouette-couture')),
  name text not null unique,
  number smallint not null unique check (number between 1 and 3),
  introduction text not null,
  created_at timestamptz not null default now()
);

insert into public.product_categories (slug, name, number, introduction) values
  ('avant-garde', 'Avant Garde', 1, 'BEYOND THE EXPECTED.'),
  ('graphic-street-wear', 'Graphic Street Wear', 2, 'MAKE YOUR STATEMENT.'),
  ('silhouette-couture', 'Silhouette Couture', 3, 'FORM. STRUCTURE. EXPRESSION.');

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.product_categories(id) on delete restrict,
  slug text not null unique,
  name text not null,
  description text,
  campaign_image_path text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.product_categories(id) on delete restrict,
  collection_id uuid references public.collections(id) on delete set null,
  slug text not null unique,
  name text not null,
  description text not null default '',
  materials text,
  production_time_days smallint check (production_time_days >= 0),
  price_cents integer not null check (price_cents >= 0),
  compare_at_price_cents integer check (compare_at_price_cents >= price_cents),
  deposit_type public.deposit_type not null default 'percentage',
  deposit_value integer not null default 50 check (deposit_value >= 0),
  customization_options jsonb not null default '{}'::jsonb,
  tags text[] not null default '{}',
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_featured boolean not null default false,
  is_published boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_deposit check (
    (deposit_type = 'percentage' and deposit_value between 1 and 100) or
    (deposit_type = 'fixed' and deposit_value <= price_cents) or
    (deposit_type = 'full' and deposit_value = 0)
  )
);
create index products_published_category_idx on public.products (category_id, is_published) where archived_at is null;
create index products_tags_idx on public.products using gin (tags);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  position smallint not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  unique (product_id, position)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  size text not null,
  colour text not null,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  price_adjustment_cents integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (product_id, size, colour)
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null,
  phone text not null,
  country text not null,
  province text,
  city text not null,
  street_address text not null,
  postal_code text,
  delivery_instructions text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses(user_id);

create table public.order_number_sequence (id bigint generated always as identity primary key);
create or replace function public.next_order_reference()
returns text language plpgsql security definer set search_path = public as $$
declare next_number bigint;
begin
  insert into public.order_number_sequence default values returning id into next_number;
  return format('TVG-%s-%s', to_char(current_date, 'YYYY'), lpad(next_number::text, 4, '0'));
end;
$$;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default public.next_order_reference(),
  user_id uuid references public.profiles(id) on delete set null,
  customer_email text not null,
  customer_name text not null,
  customer_phone text not null,
  delivery_address jsonb not null default '{}'::jsonb,
  billing_address jsonb,
  fulfilment_method text not null check (fulfilment_method in ('delivery', 'collection')),
  delivery_instructions text,
  status public.order_stage not null default 'new',
  payment_status public.payment_stage not null default 'pending',
  subtotal_cents integer not null check (subtotal_cents >= 0),
  deposit_due_cents integer not null check (deposit_due_cents >= 0),
  balance_due_cents integer not null check (balance_due_cents >= 0),
  currency char(3) not null default 'ZAR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (subtotal_cents = deposit_due_cents + balance_due_cents)
);
create index orders_customer_idx on public.orders(user_id, created_at desc);
create index orders_status_idx on public.orders(status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  sku text,
  selected_size text,
  selected_colour text,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity > 0),
  deposit_cents integer not null check (deposit_cents >= 0),
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items(order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  stage public.order_stage not null,
  note text,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  user_id uuid references public.profiles(id) on delete set null,
  method public.payment_method not null,
  status public.payment_stage not null default 'pending',
  amount_cents integer not null check (amount_cents > 0),
  currency char(3) not null default 'ZAR',
  provider_reference text unique,
  provider_payload jsonb,
  proof_storage_path text,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments(order_id, created_at desc);

create table public.custom_design_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  request_type text not null check (request_type in ('original', 'existing')),
  garment_type text not null,
  preferred_size text,
  preferred_colour text,
  preferred_fabric text,
  vision text not null,
  measurements jsonb,
  additional_instructions text,
  status public.custom_request_stage not null default 'pending_review',
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index custom_requests_customer_idx on public.custom_design_requests(user_id, created_at desc);
create index custom_requests_status_idx on public.custom_design_requests(status, created_at desc);

create table public.custom_design_images (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.custom_design_requests(id) on delete cascade,
  storage_path text not null,
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  unique(request_id, position)
);

create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.custom_design_requests(id) on delete cascade,
  version smallint not null default 1 check (version > 0),
  total_cents integer not null check (total_cents >= 0),
  deposit_cents integer not null check (deposit_cents >= 0 and deposit_cents <= total_cents),
  currency char(3) not null default 'ZAR',
  notes text,
  expires_at timestamptz,
  approved_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customer_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  values jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  is_active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  title text,
  body text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique(product_id, user_id)
);

create table public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  channel text not null check (channel in ('email', 'whatsapp', 'system')),
  template_key text not null,
  payload jsonb not null default '{}'::jsonb,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.content_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  insert into public.user_roles (user_id) values (new.id);
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end; $$;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger collections_updated before update on public.collections for each row execute function public.set_updated_at();
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();
create trigger addresses_updated before update on public.addresses for each row execute function public.set_updated_at();
create trigger orders_updated before update on public.orders for each row execute function public.set_updated_at();
create trigger payments_updated before update on public.payments for each row execute function public.set_updated_at();
create trigger requests_updated before update on public.custom_design_requests for each row execute function public.set_updated_at();
create trigger quotations_updated before update on public.quotations for each row execute function public.set_updated_at();
create trigger measurements_updated before update on public.customer_measurements for each row execute function public.set_updated_at();
create trigger announcements_updated before update on public.announcements for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin');
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.product_categories enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.custom_design_requests enable row level security;
alter table public.custom_design_images enable row level security;
alter table public.quotations enable row level security;
alter table public.customer_measurements enable row level security;
alter table public.announcements enable row level security;
alter table public.reviews enable row level security;
alter table public.notification_logs enable row level security;
alter table public.content_settings enable row level security;

create policy "profiles: self read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles: self update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "roles: self or admin read" on public.user_roles for select using (user_id = auth.uid() or public.is_admin());
create policy "categories: public read" on public.product_categories for select using (true);
create policy "categories: admin write" on public.product_categories for all using (public.is_admin()) with check (public.is_admin());
create policy "collections: public read published" on public.collections for select using (is_published or public.is_admin());
create policy "collections: admin write" on public.collections for all using (public.is_admin()) with check (public.is_admin());
create policy "products: public read published" on public.products for select using ((is_published and archived_at is null) or public.is_admin());
create policy "products: admin write" on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy "product images: public via product" on public.product_images for select using (exists(select 1 from public.products p where p.id = product_id and ((p.is_published and p.archived_at is null) or public.is_admin())));
create policy "product images: admin write" on public.product_images for all using (public.is_admin()) with check (public.is_admin());
create policy "variants: public via product" on public.product_variants for select using (is_active and exists(select 1 from public.products p where p.id = product_id and ((p.is_published and p.archived_at is null) or public.is_admin())));
create policy "variants: admin write" on public.product_variants for all using (public.is_admin()) with check (public.is_admin());
create policy "addresses: owner only" on public.addresses for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "orders: owner or admin read" on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy "order items: owner or admin read" on public.order_items for select using (exists(select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy "order history: owner or admin read" on public.order_status_history for select using (exists(select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy "payments: owner or admin read" on public.payments for select using (user_id = auth.uid() or public.is_admin());
create policy "requests: own read" on public.custom_design_requests for select using (user_id = auth.uid() or public.is_admin());
create policy "requests: authenticated own insert" on public.custom_design_requests for insert with check (user_id = auth.uid());
create policy "requests: admin update" on public.custom_design_requests for update using (public.is_admin()) with check (public.is_admin());
create policy "request images: owner or admin read" on public.custom_design_images for select using (exists(select 1 from public.custom_design_requests r where r.id = request_id and (r.user_id = auth.uid() or public.is_admin())));
create policy "request images: authenticated own insert" on public.custom_design_images for insert with check (exists(select 1 from public.custom_design_requests r where r.id = request_id and r.user_id = auth.uid()));
create policy "quotations: owner or admin read" on public.quotations for select using (public.is_admin() or exists(select 1 from public.custom_design_requests r where r.id = request_id and r.user_id = auth.uid()));
create policy "quotations: admin write" on public.quotations for all using (public.is_admin()) with check (public.is_admin());
create policy "measurements: owner only" on public.customer_measurements for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "announcements: public active read" on public.announcements for select using (is_active or public.is_admin());
create policy "announcements: admin write" on public.announcements for all using (public.is_admin()) with check (public.is_admin());
create policy "reviews: published read" on public.reviews for select using (is_published or public.is_admin() or user_id = auth.uid());
create policy "reviews: owner create" on public.reviews for insert with check (user_id = auth.uid());
create policy "reviews: owner update" on public.reviews for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: own read" on public.notification_logs for select using (user_id = auth.uid() or public.is_admin());
create policy "content: public read" on public.content_settings for select using (true);
create policy "content: admin write" on public.content_settings for all using (public.is_admin()) with check (public.is_admin());

-- Use private buckets. Product assets are served through signed URLs; custom
-- briefs must never be exposed as public objects.
insert into storage.buckets (id, name, public) values ('product-media', 'product-media', false), ('custom-references', 'custom-references', false)
on conflict (id) do nothing;
create policy "product media: admin manages" on storage.objects for all using (bucket_id = 'product-media' and public.is_admin()) with check (bucket_id = 'product-media' and public.is_admin());
create policy "custom references: owner reads" on storage.objects for select using (bucket_id = 'custom-references' and (owner_id = auth.uid() or public.is_admin()));
create policy "custom references: owner uploads" on storage.objects for insert with check (bucket_id = 'custom-references' and owner_id = auth.uid());
