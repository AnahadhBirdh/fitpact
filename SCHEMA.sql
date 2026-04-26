-- FITPACT DATABASE SCHEMA
-- Run this in Supabase SQL Editor

create extension if not exists "uuid-ossp";

-- PROFILES
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  email text not null,
  bio text default '',
  goal_calories int default 2000,
  target_weight decimal,
  streak int default 0,
  longest_streak int default 0,
  total_points int default 0,
  penalty_balance decimal default 0,
  last_meal_date date,
  created_at timestamptz default now()
);

-- MEALS
create table public.meals (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null,
  photo_url text,
  calories int default 0,
  protein decimal default 0,
  carbs decimal default 0,
  fat decimal default 0,
  notes text default '',
  judge_result text check (judge_result in ('approved', 'rejected')),
  judged_by uuid references public.profiles(id),
  judged_at timestamptz,
  is_public boolean default true,
  community_id uuid,
  created_at timestamptz default now()
);

-- FRIENDSHIPS
create table public.friendships (
  id uuid default uuid_generate_v4() primary key,
  requester_id uuid references public.profiles(id) on delete cascade not null,
  addressee_id uuid references public.profiles(id) on delete cascade not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz default now(),
  unique(requester_id, addressee_id)
);

-- WEIGHT LOGS
create table public.weight_logs (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  weight_kg decimal not null,
  date date not null,
  created_at timestamptz default now(),
  unique(user_id, date)
);

-- COMMUNITIES
create table public.communities (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text default '',
  invite_code text unique default substr(md5(random()::text), 0, 8),
  created_by uuid references public.profiles(id) not null,
  is_public boolean default true,
  created_at timestamptz default now()
);

-- COMMUNITY MEMBERS
create table public.community_members (
  id uuid default uuid_generate_v4() primary key,
  community_id uuid references public.communities(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role text default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz default now(),
  unique(community_id, user_id)
);

-- FK for community meals
alter table public.meals
  add constraint meals_community_id_fkey
  foreign key (community_id) references public.communities(id) on delete set null;

-- INDEXES
create index on public.meals(user_id, date);
create index on public.meals(community_id);
create index on public.friendships(requester_id);
create index on public.friendships(addressee_id);
create index on public.weight_logs(user_id, date);

-- RLS
alter table public.profiles enable row level security;
alter table public.meals enable row level security;
alter table public.friendships enable row level security;
alter table public.weight_logs enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;

-- PROFILES
create policy "profiles_select" on public.profiles for select using (true);
create policy "profiles_insert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update" on public.profiles for update using (auth.uid() = id);

-- MEALS
create policy "meals_select" on public.meals for select using (is_public = true or auth.uid() = user_id);
create policy "meals_insert" on public.meals for insert with check (auth.uid() = user_id);
create policy "meals_update" on public.meals for update using (true);
create policy "meals_delete" on public.meals for delete using (auth.uid() = user_id);

-- FRIENDSHIPS
create policy "friendships_select" on public.friendships for select using (auth.uid() = requester_id or auth.uid() = addressee_id);
create policy "friendships_insert" on public.friendships for insert with check (auth.uid() = requester_id);
create policy "friendships_update" on public.friendships for update using (auth.uid() = addressee_id or auth.uid() = requester_id);
create policy "friendships_delete" on public.friendships for delete using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- WEIGHT LOGS
create policy "weight_logs_all" on public.weight_logs for all using (auth.uid() = user_id);

-- COMMUNITIES
create policy "communities_select" on public.communities for select using (true);
create policy "communities_insert" on public.communities for insert with check (auth.uid() = created_by);
create policy "communities_update" on public.communities for update using (auth.uid() = created_by);

-- COMMUNITY MEMBERS
create policy "cm_select" on public.community_members for select using (true);
create policy "cm_insert" on public.community_members for insert with check (auth.uid() = user_id);
create policy "cm_delete" on public.community_members for delete using (auth.uid() = user_id);

-- STORAGE (run separately if bucket doesn't exist)
insert into storage.buckets (id, name, public) values ('food-photos', 'food-photos', true) on conflict do nothing;
create policy "food_select" on storage.objects for select using (bucket_id = 'food-photos');
create policy "food_insert" on storage.objects for insert with check (bucket_id = 'food-photos' and auth.uid() is not null);
create policy "food_delete" on storage.objects for delete using (bucket_id = 'food-photos' and auth.uid() is not null);
