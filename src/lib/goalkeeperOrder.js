// Fair goalkeeper rotation.
//
// The order of names inside a team IS the goalkeeper order — whoever is first
// goes in goal first and, over a two-hour evening, usually stands in goal more
// than whoever is last. Two goals:
//   1. Over time nobody is mostly early or mostly late (fairness).
//   2. Each player keeps MOVING through the order — first, middle, last,
//      middle… — not bouncing between the two ends (variety).
//
// So each team is ordered as an assignment problem: every (player, slot) pair
// gets a cost, and we pick the permutation with the lowest total cost.
//   - "repeat" cost: slots close to where the player stood recently are
//     expensive (recent rounds weigh more). This pushes players into slots
//     they haven't had lately — including the middle.
//   - "balance" cost: a player who has been early on average is nudged late,
//     and vice versa.
//   - a little random noise so the order is never fully predictable.

const RECENT_GAMES = 10;  // look at each player's last N rounds
const DECAY = 0.8;        // weight of each older round (newest = 1)
const SPREAD = 0.2;       // how wide "near the same slot" is (0..1 scale)
const BALANCE = 1.2;      // strength of the early/late balancing
const NOISE = 0.25;       // random nudge per (player, slot)

// pastRounds: rounds with `teams` (arrays of player ids, in stored order) and
// `date`. Returns Map<playerId, number[]> — the player's recent relative slots
// (0 = first, 1 = last), newest first.
export function goalkeeperEarliness(pastRounds) {
  const byPlayer = new Map();
  const rounds = [...(pastRounds || [])]
    .filter((r) => Array.isArray(r.teams))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  for (const r of rounds) {
    for (const team of r.teams) {
      if (!Array.isArray(team) || team.length < 2) continue;
      team.forEach((id, i) => {
        const list = byPlayer.get(id) || [];
        if (list.length < RECENT_GAMES) list.push(i / (team.length - 1));
        byPlayer.set(id, list);
      });
    }
  }
  return byPlayer;
}

function slotCost(history, slot) {
  if (!history || history.length === 0) return 0;
  let repeat = 0;
  let weightSum = 0;
  let avg = 0;
  history.forEach((pos, k) => {
    const w = Math.pow(DECAY, k);
    repeat += w * Math.exp(-((pos - slot) ** 2) / (2 * SPREAD * SPREAD));
    weightSum += w;
    avg += w * pos;
  });
  avg /= weightSum;
  // avg < 0.5 → was early on average → cost for early slots, credit for late.
  const shrink = history.length / (history.length + 2);
  const balance = BALANCE * shrink * (0.5 - avg) * (1 - 2 * slot);
  return repeat + balance;
}

// Lowest-cost assignment of n players to n slots. Teams are small (≤ ~8), so
// a DFS with pruning over permutations is instant.
function bestAssignment(cost) {
  const n = cost.length;
  const used = new Array(n).fill(false);
  const cur = new Array(n);
  let best = null;
  let bestCost = Infinity;
  const go = (slot, acc) => {
    if (acc >= bestCost) return;
    if (slot === n) { bestCost = acc; best = cur.slice(); return; }
    for (let p = 0; p < n; p++) {
      if (used[p]) continue;
      used[p] = true; cur[slot] = p;
      go(slot + 1, acc + cost[p][slot]);
      used[p] = false;
    }
  };
  go(0, 0);
  return best;
}

// Orders one team; index 0 goes in goal first.
export function fairGoalkeeperOrder(ids, history) {
  const list = [...ids];
  const n = list.length;
  if (n < 2) return list;
  if (n > 9) return list.sort(() => Math.random() - 0.5); // safety: never expected
  const cost = list.map((id) => {
    const h = history?.get?.(id);
    return Array.from({ length: n }, (_, s) =>
      slotCost(h, s / (n - 1)) + Math.random() * NOISE);
  });
  return bestAssignment(cost).map((p) => list[p]);
}
