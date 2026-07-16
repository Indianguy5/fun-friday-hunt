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
  email: string;
  name: string;
  avatar_url: string | null;
  team_id: number | null;
  position: number | null;
  created_at: string;
}

export interface Task {
  number: number;
  title: string;
  description: string;
  location_hint: string;
  code: string;
  qr_token: string;
}
