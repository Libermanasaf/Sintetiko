// Fair goalkeeper rotation.
//
// The order of names inside a team IS the goalkeeper order — whoever is first
// goes in goal first and usually stands in goal for more games than whoever is
// sixth. A plain shuffle is fair only on average; over a season some players
// kept landing early and others late. So each team is ordered by HISTORY:
// players who were placed early recently go later this time, and vice versa,
// with a little randomness so the order is never fully predictable.

const RECENT_GAMES = 10; // look at each player's last N rounds
const PRIOR_GAMES = 2;   // shrink thin histories toward the neutral middle
const JITTER = 0.12;     // ± random nudge so equal histories still vary

// pastRounds: rounds with `teams` (arrays of player ids, in stored order) and
// `date`. Returns Map<playerId, earliness 0..1> — 1 = always first, 0 = always
// last, 0.5 = neutral / no history.
export function goalkeeperEarliness(pastRounds) {
  const byPlayer = new Map(); // id -> earliness values, newest first
  const rounds = [...(pastRounds || [])]
    .filter((r) => Array.isArray(r.teams))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  for (const r of rounds) {
    for (const team of r.teams) {
      if (!Array.isArray(team) || team.length < 2) continue;
      team.forEach((id, i) => {
        const list = byPlayer.get(id) || [];
        if (list.length < RECENT_GAMES) list.push(1 - i / (team.length - 1));
        byPlayer.set(id, list);
      });
    }
  }
  const out = new Map();
  for (const [id, list] of byPlayer) {
    const sum = list.reduce((s, x) => s + x, 0);
    out.set(id, (sum + 0.5 * PRIOR_GAMES) / (list.length + PRIOR_GAMES));
  }
  return out;
}

// Orders one team: least-early-recently goes first (into goal first).
export function fairGoalkeeperOrder(ids, earliness) {
  return [...ids]
    .map((id) => ({
      id,
      key: (earliness?.get(id) ?? 0.5) + (Math.random() * 2 - 1) * JITTER,
    }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.id);
}
