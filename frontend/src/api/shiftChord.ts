export type AggregationMethod =
  | "maxIntervalOnly"
  | "maxIntervalFullness"
  | "intervalVectorMatching";

export interface ChordDTO {
  currentChord: number[];
  prevChord: number[];
  nextChord: number[];
  key: string;
  dissonanceMetric: string;
  aggregationMethod: AggregationMethod;
}

export interface ShiftChordResult {
  newChord: number[];
}

export async function shiftChordOnBackend(
  dto: ChordDTO,
  baseUrl = "http://localhost:4000",
): Promise<ShiftChordResult> {
  const response = await fetch(`${baseUrl}/api/shift-chord`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(dto),
  });

  if (!response.ok) {
    throw new Error(`Shift chord failed: ${response.status}`);
  }

  return (await response.json()) as ShiftChordResult;
}

