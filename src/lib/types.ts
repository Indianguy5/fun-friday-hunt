export type GameStatus = "registration" | "active";

export interface GameState {
  id: number;
  status: GameStatus;
  started_at: string | null;
}

export interface Team {
  id: number;
  name: string;
  start_offset: number;
  progress: number;
  finished_at: string | null;
}

export interface Player {
  id: string;
  name: string;
  team_id: number | null;
  position: number | null;
  created_at: string;
  // Not fetched by the game screens (kept out of the hot query to cut
  // egress ~70% with 200 players polling); present on server-side reads.
  email?: string;
  avatar_url?: string | null;
}

export interface Task {
  number: number;
  title: string;
  description: string;
  location_hint: string;
  code: string;
  qr_token: string;
}
