-- ============================================================
-- Fun Friday Treasure Hunt - Supabase schema
-- Paste this whole file into the Supabase SQL Editor and Run.
-- Safe to re-run: it drops and recreates everything.
-- ============================================================

drop table if exists public.players cascade;
drop table if exists public.teams cascade;
drop table if exists public.tasks cascade;
drop table if exists public.game_state cascade;

-- Single-row table holding the overall game phase
create table public.game_state (
  id int primary key check (id = 1),
  status text not null default 'registration'
    check (status in ('registration', 'active')),
  started_at timestamptz
);
insert into public.game_state (id) values (1);

create table public.teams (
  id int primary key,
  name text not null,
  start_offset int not null default 0, -- rotation: team k begins at station k
  progress int not null default 0,     -- number of tasks completed (0..20)
  finished_at timestamptz
);

create table public.players (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null,
  avatar_url text,
  team_id int references public.teams (id) on delete set null,
  position int, -- 1-based order within the team (person 1 does task 1, etc.)
  created_at timestamptz not null default now()
);

-- Task content is NEVER readable by players directly (no RLS select policy).
-- The app reveals it through server routes only after QR scan + turn check.
create table public.tasks (
  number int primary key check (number between 1 and 20),
  title text not null,
  description text not null,
  location_hint text not null,
  code text not null,                                -- secret completion code printed at the station
  qr_token uuid not null default gen_random_uuid()   -- what the printed QR code links to
);

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------
alter table public.game_state enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.tasks enable row level security; -- no policies => clients can't read tasks

create policy "read game state" on public.game_state
  for select to authenticated using (true);

create policy "read teams" on public.teams
  for select to authenticated using (true);

create policy "read players" on public.players
  for select to authenticated using (true);

-- A signed-in user may register themselves (insert their own row only)
create policy "register self" on public.players
  for insert to authenticated with check (auth.uid() = id);

-- ------------------------------------------------------------
-- Realtime: broadcast changes on these tables to connected clients
-- ------------------------------------------------------------
alter publication supabase_realtime add table public.game_state;
alter publication supabase_realtime add table public.teams;
alter publication supabase_realtime add table public.players;

-- ------------------------------------------------------------
-- 20 starter tasks - edit them in the app's Admin panel later.
-- The "code" is the secret you print/hand out at each station.
-- ------------------------------------------------------------
insert into public.tasks (number, title, description, location_hint, code) values
  (1,  'Human Tower',        'With your helper, stack 6 paper cups into a pyramid using only one hand each.', 'Near the reception desk', 'MANGO42'),
  (2,  'Emoji Charades',     'Act out the movie written on the card at this station until your helper guesses it. No words allowed!', 'By the water cooler', 'TIGER07'),
  (3,  'Blind Sketch',       'Blindfolded, draw the office logo while your helper gives voice directions only.', 'Meeting room A', 'PIXEL13'),
  (4,  'Paper Plane Ace',    'Fold a paper plane and land it inside the basket 3 metres away. 5 attempts max.', 'The pantry corner', 'ROCKET9'),
  (5,  'Memory Lane',        'Look at the tray of 12 objects for 20 seconds, cover it, then name at least 9 from memory.', 'Near the printer station', 'LOTUS55'),
  (6,  'Tongue Twister',     'Say the tongue twister on the card 3 times fast without a mistake. Your helper is the judge!', 'Cafeteria entrance', 'COBRA21'),
  (7,  'Sticky Note Mosaic', 'Recreate the pattern shown on the card using sticky notes on the glass wall.', 'The phone booth pods', 'NEON888'),
  (8,  'One-Minute Quiz',    'Answer 5 office trivia questions on the card. Your helper can assist on 2 of them.', 'Near the HR cabin', 'QUARK33'),
  (9,  'Balloon Keepy-Up',   'Keep a balloon in the air for 30 seconds using only your heads - both of you!', 'The lounge sofas', 'DELTA66'),
  (10, 'Team Anthem',        'Compose and perform a 4-line rap about your team name. The station volunteer must approve!', 'Main stage / host desk', 'FINALE1'),
  (11, 'Back-to-Back Draw',  'Sit back-to-back. Your helper describes the picture on the card; you draw it without peeking. 70% match to pass!', 'Meeting room B', 'ZEBRA19'),
  (12, 'Straw Transfer',     'Move 5 candies from one bowl to another using only a straw and suction. Helper keeps count.', 'The snacks counter', 'HONEY31'),
  (13, 'Word Chain Blitz',   'With your helper, alternate naming Bollywood movies for 45 seconds without repeating or pausing 5+ seconds.', 'Near the elevator lobby', 'RHINO77'),
  (14, 'Shoe Scramble',      'Both remove one shoe into the pile, mix them up, then find and wear each other''s shoe in 30 seconds.', 'The shoe rack / entrance mat', 'FLASH24'),
  (15, 'Blind Taste Test',   'Blindfolded, identify 3 of the 4 mystery snacks. Your helper feeds you (gently!).', 'The pantry table', 'SPICE10'),
  (16, 'Paper Bridge',       'Build a bridge between two chairs using only 5 sheets of paper. It must hold a stapler for 5 seconds.', 'Near the stationery cupboard', 'ATLAS62'),
  (17, 'Silent Line-Up',     'Recruit 4 bystanders and arrange them by birthday month - nobody is allowed to speak!', 'The open collaboration area', 'MIME404'),
  (18, 'Selfie Scavenger',   'Take one selfie containing: a plant, a red object, and a thumbs-up from a stranger. Show the volunteer.', 'Near the big window plants', 'SMILE89'),
  (19, 'Knot Masters',       'You and your helper hold opposite ends of a rope and tie a knot in the middle without letting go.', 'Near the notice board', 'SAILOR5'),
  (20, 'Victory Dance',      'Learn and perform the 15-second dance move the volunteer shows you. Full commitment required!', 'Main stage / host desk', 'GROOVE1');
