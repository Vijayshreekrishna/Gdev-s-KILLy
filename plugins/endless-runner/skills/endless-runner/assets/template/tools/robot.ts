/**
 * Robot sailors for My Journey, with human limits, used by the tests and the balance table.
 * Each sailor plans a line through the next few rows of hazards it can see: every row gets a set of candidate
 * positions across the stream, and a small search keeps only moves the boat can make in time (`reach`), choosing the
 * path with the fewest hits. Human limits on top:
 * - sight: notices a thing only within a few seconds of travel, varying per thing;
 * - reaction: re-plans after a delay with a long tail; steers toward its last plan in between;
 * - illusions: reads a gate's tell only when close enough (stronger sailors read it earlier); otherwise guesses;
 * - slips: now and then steers the wrong way for a moment; aim and hop timing jitter.
 * Skill 1 is the oracle: instant, sees everything, never fooled. If the oracle is ever hurt, the stream is unfair.
 * In lanes mode the same sailor plans over the three lanes instead (a lane change takes LANE_T), and only moves
 * when the lanes it slides through are clear.
 * Run `node tools/robot.ts [rides] [max metres] [steer|lanes]` for the balance table.
 */
import { AIR, BOAT_R, DT, Game, LANE_T, LANE_V, LANES, STEER, laneX, reach, rng, type Cmd, type Controls, type Thing } from '../src/sim.ts';

export const SKILL = { beginner: 0.35, normal: 0.5, expert: 0.7, oracle: 1 } as const;
type Row = { s: number; things: Thing[]; allow?: [number, number] };

export function robot(skill: number, seed: number) {
  const r = rng(seed * 7 + 3), gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) * 1.7; };
  const oracle = skill >= 1; let target = 0, wait = 0, slip = 0, hopAt = -1;
  const look = new Map<number, number>(), readAt = new Map<number, number>(), guess = new Map<number, number>();
  const sightOf = (id: number, v: number) => { let f = look.get(id); if (f === undefined) { f = 0.7 + r() * 0.6; look.set(id, f); } return oracle ? 1e9 : v * (0.75 + 1.4 * skill) * f; };
  /** The rows of hazards this sailor can see, nearest first. */
  function rows(g: Game, v: number) {
    const out: Row[] = [], horizon = g.s + v * (1.6 + 2 * skill);
    for (const t of g.things) {
      if (t.taken || t.kind === 'drop' || t.s < g.s - (g.lanes && t.kind === 'twig' ? 0.15 : t.r + 0.15)) continue; if (t.s > horizon) break;
      if (t.s - g.s > sightOf(t.id, v)) continue;
      const last = out[out.length - 1]; if (last && t.s - last.s < 0.45) last.things.push(t); else out.push({ s: t.s, things: [t] });
    }
    for (const q of g.gates) {
      if (q.done || q.s + q.len < g.s || q.s > horizon) continue;
      let pick = q.truth;
      if (!oracle) {
        // a lane change is quick, so in lanes mode the tell has to be read closer before it helps
        let at = readAt.get(q.id); if (at === undefined) { at = v * (g.lanes ? 0.15 + 0.75 * skill : 0.5 + 1.7 * skill) * (0.6 + r() * 0.8); readAt.set(q.id, at); }
        if (q.s - g.s > at) { let gu = guess.get(q.id); if (gu === undefined) { gu = Math.floor(r() * q.opts.length); guess.set(q.id, gu); } pick = gu; }
      }
      const o = q.opts[pick], end = q.kind === 'fork' ? q.s + q.len - 2 : q.s;
      const m = q.kind === 'fork' ? BOAT_R + 0.06 : BOAT_R * 0.6;
      if (end > g.s) out.push({ s: end, things: [], allow: [o[0] + m, o[1] - m] });
      if (q.kind === 'fork' && q.s > g.s) out.push({ s: q.s + 0.5, things: [], allow: [o[0] + m, o[1] - m] });
    }
    return out.sort((a, b) => a.s - b.s).slice(0, oracle ? 7 : 1 + Math.floor(skill * 5));
  }
  function rowCost(row: Row, c: number, W: number) {
    let cost = Math.abs(c) > W / 2 - BOAT_R - 0.02 ? 100 : 0;
    if (row.allow && (c < row.allow[0] || c > row.allow[1])) cost += 60;
    for (const t of row.things) {
      const gap = Math.abs(c - t.x);
      if (t.kind === 'rock' && gap < t.r + 0.13) cost += 100; else if (t.kind === 'rock' && gap < t.r + 0.24) cost += (t.r + 0.24 - gap) * 25;
      if (t.kind === 'twig' && gap < t.r + BOAT_R) cost += t.r * 2 >= W - 0.05 ? 0 : 40;
      if (t.kind === 'pool' && gap < t.r + 0.05) cost += 4;
      if ((t.kind === 'petal' || t.kind === 'fold') && gap < 0.15) cost -= t.kind === 'fold' ? 1.5 : 0.3;
    }
    return cost;
  }
  /** Search over rows: at each row, every candidate reachable from the last row's candidate in the time between. */
  function plan(g: Game, v: number) {
    const rs = rows(g, v); if (!rs.length) return 0;
    const N = 23, cand = (s: number) => { const W = g.track.width(s), m = W / 2 - BOAT_R - 0.03; return Array.from({ length: N }, (_, i) => -m + (2 * m * i) / (N - 1)); };
    let prevX = [g.x], prevCost = [0], prevS = g.s, first: number[] = [0];
    for (let k = 0; k < rs.length; k++) {
      const row = rs[k], xs = cand(row.s), W = g.track.width(row.s), dt = (row.s - prevS) / v - (k === 0 ? 0.05 : 0.22), lim = reach(dt) + 0.04;
      // first move: where the boat can be by this row from its real sideways speed, steering fully either way
      const A = STEER.a / STEER.drag, e = (1 - Math.exp(-STEER.drag * Math.max(0, dt))) / STEER.drag, at = (u: number) => g.x + A * u * Math.max(0, dt) + (g.vx - A * u) * e;
      const lo = at(-0.9), hi = at(0.9);
      const cost: number[] = [], from: number[] = [];
      for (let i = 0; i < N; i++) {
        let best = Infinity, bj = 0;
        for (let j = 0; j < prevX.length; j++) { const d = Math.abs(xs[i] - prevX[j]), out = k === 0 ? Math.max(0, lo - xs[i], xs[i] - hi) : Math.max(0, d - lim); const c = prevCost[j] + (out > 0 ? 200 + out * 50 : d * 0.15) + (k === 0 && Math.abs(xs[i] - target) > 0.15 ? 0.4 : 0); if (c < best) { best = c; bj = j; } }
        cost.push(best + rowCost(row, xs[i], W)); from.push(k === 0 ? i : first[bj]);
      }
      prevX = xs; prevCost = cost; prevS = row.s; first = from;
    }
    let bi = 0; for (let i = 1; i < prevCost.length; i++) if (prevCost[i] < prevCost[bi]) bi = i;
    return cand(rs[0].s)[first[bi]];
  }
  /** Lanes mode: the same search over three lanes. Returns the lane to be in at the first row. */
  function lanePlan(g: Game, v: number) {
    const rs = rows(g, v); if (!rs.length) return g.lane;
    let prevCost = [0], prevL = [Math.round(g.x / laneX(1))], prevS = g.s, first = [0];
    for (let k = 0; k < rs.length; k++) {
      const row = rs[k], W = g.track.width(row.s), dt = (row.s - prevS) / v - (k === 0 ? 0.05 : 1 / v), cost: number[] = [], from: number[] = [];
      for (const i of LANES) {
        let best = Infinity, bj = 0;
        for (let j = 0; j < prevL.length; j++) {
          const need = k === 0 ? Math.abs(laneX(i) - g.x) / LANE_V : Math.abs(i - prevL[j]) * LANE_T, out = need > dt ? 200 + (need - dt) * 50 : Math.abs(i - prevL[j]) * 0.15;
          const c = prevCost[j] + out + (k === 0 && i !== target ? 0.4 : 0); if (c < best) { best = c; bj = j; }
        }
        cost.push(best + rowCost(row, laneX(i), W)); from.push(k === 0 ? i : first[bj]);
      }
      prevL = [...LANES]; prevCost = cost; prevS = row.s; first = from;
    }
    let bi = 0; for (let i = 1; i < prevCost.length; i++) if (prevCost[i] < prevCost[bi]) bi = i;
    return first[bi];
  }
  /** Lanes mode: nothing in the way while sliding from where the boat is to the next lane over. */
  function clearTo(g: Game, dir: number, v: number) {
    // only the half of the slide nearer the new lane counts: a rock in the lane being left is a reason to go
    const to = laneX(Math.max(-1, Math.min(1, g.lane + dir))), mid = to - dir * laneX(1) * 0.5, lo = Math.min(mid, to), hi = Math.max(mid, to), s1 = g.s + v * LANE_T + 0.5;
    for (const t of g.things) {
      if (t.s > s1) break; if (t.taken || t.s < g.s - 0.5) continue;
      if (t.kind === 'rock' || t.kind === 'pool' || (t.kind === 'twig' && t.r * 2 < g.track.width(t.s) - 0.05)) { const m = t.r + (t.kind === 'twig' ? BOAT_R : 0.12); if (t.x + m > lo && t.x - m < hi) return false; }
    }
    return true;
  }
  let slipPress = false;
  function laneCmd(g: Game, v: number): Cmd {
    if (oracle || wait <= 0) {
      wait = oracle ? 0 : (0.5 - 0.36 * skill) * Math.exp(0.45 * gauss());
      // a slip is a whole wrong lane here (in steer mode it is a short wrong pull), so it happens less often
      if (!oracle && r() < 0.015 * (1 - skill)) slipPress = true;
      target = lanePlan(g, v);
    }
    let lane = 0;
    if (slipPress) { slipPress = false; lane = g.lane === 0 ? (r() < 0.5 ? -1 : 1) : -g.lane; }
    else if (target !== g.lane) { const dir = Math.sign(target - g.lane); if (clearTo(g, dir, v)) lane = dir; }
    return { lane, hop: hopNow(g, v) };
  }
  /** Hop over a twig in the way, timed to be in the air as it passes under. */
  function hopNow(g: Game, v: number) {
    const tw = g.things.find((t) => t.kind === 'twig' && !t.taken && t.s > g.s && Math.abs(t.x - g.x) < t.r + BOAT_R);
    if (tw && tw.s - g.s < sightOf(tw.id, v)) {
      if (hopAt < 0) hopAt = AIR * 0.45 + (oracle ? 0 : gauss() * 0.07 * (1 - skill));
      if ((tw.s - g.s) / v <= hopAt) { hopAt = -1; return true; }
    } else hopAt = -1;
    return false;
  }
  return (g: Game): Cmd => {
    const v = Math.max(0.5, g.speed);
    wait -= DT; slip -= DT;
    if (g.lanes) return laneCmd(g, v);
    if (oracle || wait <= 0) {
      wait = oracle ? 0 : (0.5 - 0.36 * skill) * Math.exp(0.45 * gauss());
      if (!oracle && r() < 0.045 * (1 - skill)) slip = 0.22;
      target = plan(g, v) + (oracle ? 0 : gauss() * 0.08 * (1 - skill));
    }
    // steer toward the line: proportional with damping, plus the bend's push and the middle's pull for skilled sailors
    const inFork = g.gates.some((q) => q.kind === 'fork' && g.s > q.s - 2 && g.s < q.s + q.len);
    let steer = (target - g.x) * 5 - g.vx * 1.1 + (0.5 * v * v * g.track.curv(g.s) + (inFork ? 0 : STEER.centre * g.x)) * (0.5 + 0.5 * skill) / STEER.a;
    if (slip > 0) steer = -steer;
    return { steer: Math.max(-1, Math.min(1, steer)), hop: hopNow(g, v) };
  };
}

/** Ride one game to the end (or `max` metres) and report what happened. */
export function ride(seed: number, skill: number, max = 8000, tutorial = false, controls?: Controls) {
  const g = new Game(seed, tutorial, controls), bot = robot(skill, seed); let hurts = 0, fooled = 0, steps = 0;
  while (!g.done && g.s < max && steps < 60 * 60 * 90) {
    g.step(bot(g)); steps++;
    for (const e of g.ev) { if (['hit', 'twig', 'stuck', 'crash'].includes(e.k)) hurts++; if (e.k === 'stuck' || e.k === 'crash') fooled++; }
    g.ev = [];
  }
  return { dist: g.s, hurts, fooled, seen: g.seen, petals: g.petals, soak: g.soak, done: g.done };
}

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('robot.ts')) {
  const rides = Number(process.argv[2] ?? 30), max = Number(process.argv[3] ?? 8000), mode = process.argv[4] as Controls | undefined;
  console.log(`${rides} rides each, stopped at ${max} m${mode ? `, ${mode}` : ''}\nsailor      median m   reach 1 km   reach 3 km   fooled by illusions   hurt per km`);
  for (const [name, s] of Object.entries(SKILL)) {
    const rs = Array.from({ length: rides }, (_, i) => ride(i + 1, s, max, false, mode)), ds = rs.map((x) => x.dist).sort((a, b) => a - b), med = ds[Math.floor(ds.length / 2)];
    const km = (m: number) => `${Math.round((100 * ds.filter((d) => d >= m).length) / ds.length)}%`, fooled = rs.reduce((a, x) => a + x.fooled, 0), hurt = rs.reduce((a, x) => a + x.hurts, 0), metres = rs.reduce((a, x) => a + x.dist, 0);
    console.log(`${name.padEnd(10)} ${String(Math.round(med)).padStart(8)}   ${km(1000).padStart(10)}   ${km(3000).padStart(10)}   ${String(fooled).padStart(19)}   ${((1000 * hurt) / metres).toFixed(2).padStart(11)}`);
  }
}
