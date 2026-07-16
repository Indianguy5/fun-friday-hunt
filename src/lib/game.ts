export const TASK_COUNT = 20;
export const TEAM_COUNT = 20;

export const TEAM_NAMES = [
  "Pixel Pirates",
  "Chai Chasers",
  "Ninja Nachos",
  "Turbo Turtles",
  "Meme Machines",
  "Samosa Squad",
  "Rocket Rangers",
  "Disco Dinos",
  "Waffle Warriors",
  "Quantum Quokkas",
  "Biryani Bandits",
  "Laser Llamas",
  "Cosmic Cobras",
  "Filter Coffee FC",
  "Thunder Thalis",
  "Glitch Gladiators",
  "Mango Mavericks",
  "Panic Pandas",
  "Sonic Samurais",
  "Firewall Falcons",
];

export interface TurnInfo {
  finished: boolean;
  /** 0-based slot = how many tasks the team has completed */
  slot: number;
  /** Station number (1-20) the team must go to right now */
  taskNumber: number | null;
  /** 0-based roster index of the player whose turn it is */
  currentIdx: number | null;
  /** 0-based roster index of the previous player, who helps (null on the first task) */
  helperIdx: number | null;
  /** 0-based roster index of the player who is up next */
  nextIdx: number | null;
}

/**
 * The relay rules:
 *  - Person 1 does task slot 1, person 2 does slot 2, ... wrapping to
 *    person 1 again when the team has fewer members than tasks.
 *  - The person who did the previous task collaborates with the current one.
 *  - Every team does the same 20 stations in a rotated order (a Latin
 *    square): team with start_offset k goes k+1, k+2, ..., 20, 1, ..., k.
 *    At any point in the game, no two teams need the same station.
 */
export function getTurnInfo(
  progress: number,
  startOffset: number,
  teamSize: number
): TurnInfo {
  const finished = progress >= TASK_COUNT;
  const slot = Math.min(progress, TASK_COUNT - 1);
  if (teamSize <= 0 || finished) {
    return {
      finished,
      slot,
      taskNumber: null,
      currentIdx: null,
      helperIdx: null,
      nextIdx: null,
    };
  }
  const currentIdx = progress % teamSize;
  // On tiny teams the "previous" or "next" player can be the current one -
  // suppress those so the UI doesn't say "helped by YOU" on your own turn.
  let helperIdx: number | null =
    progress === 0 ? null : (progress - 1) % teamSize;
  if (helperIdx === currentIdx) helperIdx = null;
  let nextIdx: number | null =
    progress + 1 >= TASK_COUNT ? null : (progress + 1) % teamSize;
  if (nextIdx === currentIdx) nextIdx = null;

  return {
    finished: false,
    slot: progress,
    taskNumber: stationForSlot(startOffset, progress),
    currentIdx,
    helperIdx,
    nextIdx,
  };
}

/** Station number (1-20) a team visits at a given 0-based slot */
export function stationForSlot(startOffset: number, slot: number): number {
  return ((startOffset + slot) % TASK_COUNT) + 1;
}

/**
 * Split n players into exactly 20 teams, as equal as possible.
 * 200 -> 20 teams of 10; 187 -> 20 teams of 10/9. If fewer than 20
 * people register (e.g. a dry run), make n teams of 1 instead.
 */
export function teamSizes(n: number): number[] {
  const numTeams = Math.max(1, Math.min(TEAM_COUNT, n));
  const base = Math.floor(n / numTeams);
  const extra = n % numTeams;
  return Array.from({ length: numTeams }, (_, i) => base + (i < extra ? 1 : 0));
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}
