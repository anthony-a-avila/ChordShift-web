import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

export type AggregationMethod =
  | "maxIntervalOnly"
  | "maxIntervalFullness"
  | "intervalVectorMatching";

export interface ChordDTO {
  currentChord: number[]; // pitch classes 0–11
  prevChord: number[];
  nextChord: number[];
  key: string; // currently unused in the core algo
  dissonanceMetric: string; // profile name: "default", "circle_of_fifths", etc.
  aggregationMethod: AggregationMethod;
}

export interface ShiftChordResult {
  newChord: number[];
}

type DissonanceProfile = number[]; // length 12

// Lazy-load dissonance profiles from the shared JSON.
const dissonanceProfiles: Record<string, DissonanceProfile> = (() => {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const jsonPath = path.resolve(__dirname, "../dissonance_profiles.json");
  const raw = fs.readFileSync(jsonPath, "utf-8");
  const parsed = JSON.parse(raw) as Record<string, number[]>;
  return parsed;
})();

function getProfile(name: string): DissonanceProfile {
  return dissonanceProfiles[name] ?? dissonanceProfiles["default"];
}

function normalizeChord(chord: number[]): number[] {
  const pcs = Array.from(
    new Set(
      chord
        .map((n) => n % 12)
        .filter((n) => Number.isFinite(n) && n >= 0 && n < 12),
    ),
  );
  pcs.sort((a, b) => a - b);
  return pcs;
}

function interval(a: number, b: number): number {
  const diff = Math.abs(b - a) % 12;
  return diff;
}

function intervalScores(
  chord: number[],
  profile: DissonanceProfile,
): number[] {
  const scores: number[] = [];
  for (let i = 0; i < chord.length; i += 1) {
    for (let j = i + 1; j < chord.length; j += 1) {
      const iv = interval(chord[i], chord[j]);
      scores.push(profile[iv]);
    }
  }
  return scores;
}

function chordDissonanceMaxInterval(
  chord: number[],
  profile: DissonanceProfile,
): [number, number] {
  if (chord.length <= 1) return [0, 1];
  const scores = intervalScores(chord, profile);
  if (!scores.length) return [0, 1];
  const maxScore = Math.max(...scores);
  const freq = scores.filter((s) => s === maxScore).length;
  return [maxScore, freq];
}

function chordDissonanceFullness(
  chord: number[],
  profile: DissonanceProfile,
): number {
  if (chord.length <= 1) return 0;
  const scores = intervalScores(chord, profile);
  if (!scores.length) return 0;
  const sum = scores.reduce((acc, v) => acc + v, 0);
  return sum / scores.length;
}

function intervalVector(chord: number[]): number[] {
  const vec = new Array<number>(12).fill(0);
  for (let i = 0; i < chord.length; i += 1) {
    for (let j = i + 1; j < chord.length; j += 1) {
      const iv = interval(chord[i], chord[j]);
      vec[iv] += 1;
    }
  }
  return vec;
}

function symmetricDiffSize(a: number[], b: number[]): number {
  let count = 0;
  for (let pc = 0; pc < 12; pc += 1) {
    const inA = a.includes(pc);
    const inB = b.includes(pc);
    if (inA !== inB) count += 1;
  }
  return count;
}

function chordsEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function allChordsOfSize(k: number): number[][] {
  if (k <= 0 || k > 12) return [];
  const chords: number[][] = [];
  const maxMask = 1 << 12;
  for (let mask = 1; mask < maxMask; mask += 1) {
    if (popCount(mask) !== k) continue;
    const chord: number[] = [];
    for (let pc = 0; pc < 12; pc += 1) {
      if (mask & (1 << pc)) chord.push(pc);
    }
    chords.push(chord);
  }
  return chords;
}

function popCount(mask: number): number {
  let m = mask >>> 0;
  let count = 0;
  while (m) {
    m &= m - 1;
    count += 1;
  }
  return count;
}

export function shiftChord(dto: ChordDTO): ShiftChordResult {
  const profile = getProfile(dto.dissonanceMetric);

  const current = normalizeChord(dto.currentChord ?? []);
  const prev = normalizeChord(dto.prevChord ?? []);
  const next = normalizeChord(dto.nextChord ?? []);

  if (!current.length) {
    return { newChord: current };
  }

  const k = current.length;
  const candidates = allChordsOfSize(k);

  const method: AggregationMethod =
    dto.aggregationMethod ?? "maxIntervalOnly";

  const EXCLUSION = {
    current,
    prev,
    next,
  };

  // Specialised path for interval vector matching:
  //   - only consider chords with the *same* interval vector
  //   - never return the current chord, or chords identical to
  //     immediate neighbours
  //   - randomly sample from all matches so repeated SHIFT calls
  //     explore the whole space instead of bouncing between two.
  if (method === "intervalVectorMatching") {
    const targetVector = intervalVector(current);
    const matching: number[][] = [];

    for (const cand of candidates) {
      if (cand.length !== k) continue;
      if (chordsEqual(cand, EXCLUSION.current)) continue;
      if (prev.length && chordsEqual(cand, EXCLUSION.prev)) continue;
      if (next.length && chordsEqual(cand, EXCLUSION.next)) continue;

      const vec = intervalVector(cand);
      let same = true;
      for (let i = 0; i < 12; i += 1) {
        if (vec[i] !== targetVector[i]) {
          same = false;
          break;
        }
      }
      if (same) {
        matching.push(cand);
      }
    }

    if (!matching.length) {
      // No alternative chord with the same interval vector –
      // fall back to keeping the current chord.
      return { newChord: current };
    }

    const idx = Math.floor(Math.random() * matching.length);
    return { newChord: matching[idx] };
  }

  // Generic path for the "max interval" modes.
  const [targetMaxScore, targetMaxFreq] = chordDissonanceMaxInterval(
    current,
    profile,
  );
  const targetFullness = chordDissonanceFullness(current, profile);

  type ScoredChord = { chord: number[]; cost: number };
  const scored: ScoredChord[] = [];

  for (const cand of candidates) {
    if (cand.length !== k) continue;
    // Never return the existing chord or exact copies of the
    // immediate neighbours – this avoids obvious toggling
    // behaviour when pressing SHIFT repeatedly.
    if (chordsEqual(cand, EXCLUSION.current)) continue;
    if (prev.length && chordsEqual(cand, EXCLUSION.prev)) continue;
    if (next.length && chordsEqual(cand, EXCLUSION.next)) continue;

    // 1) Metric cost based on selected aggregation method
    let metricCost = 0;
    switch (method) {
      case "maxIntervalOnly": {
        const [score, freq] = chordDissonanceMaxInterval(cand, profile);
        const scoreDiff = Math.abs(score - targetMaxScore);
        const freqDiff = Math.abs(freq - targetMaxFreq);
        metricCost = scoreDiff * 10 + freqDiff;
        break;
      }
      case "maxIntervalFullness": {
        const avg = chordDissonanceFullness(cand, profile);
        metricCost = Math.abs(avg - targetFullness);
        break;
      }
      default: {
        const [score, freq] = chordDissonanceMaxInterval(cand, profile);
        const scoreDiff = Math.abs(score - targetMaxScore);
        const freqDiff = Math.abs(freq - targetMaxFreq);
        metricCost = scoreDiff * 10 + freqDiff;
        break;
      }
    }

    // 2) Neighbor cost: keep chord close to current and neighbors
    const diffCurrent = symmetricDiffSize(current, cand);
    const diffPrev = prev.length ? symmetricDiffSize(prev, cand) : 0;
    const diffNext = next.length ? symmetricDiffSize(next, cand) : 0;

    const neighborCost = diffCurrent * 2 + diffPrev + diffNext;

    // 3) Total cost: prioritise metric similarity, then neighbor smoothness
    const cost = metricCost * 10 + neighborCost;
    scored.push({ chord: cand, cost });
  }

  if (!scored.length) {
    return { newChord: current };
  }

  // Allow some randomness among "equally good" candidates so
  // repeated SHIFT calls explore nearby options instead of
  // always picking the single global minimum. Any chord within
  // a small tolerance of the best cost is eligible.
  let bestCost = Number.POSITIVE_INFINITY;
  for (const s of scored) {
    if (s.cost < bestCost) bestCost = s.cost;
  }

  const TOLERANCE = 1; // small fixed window around the best cost
  const nearBest = scored.filter((s) => s.cost <= bestCost + TOLERANCE);
  const pool = nearBest.length ? nearBest : scored;
  const choice =
    pool[Math.floor(Math.random() * pool.length)];

  return { newChord: choice.chord };
}
