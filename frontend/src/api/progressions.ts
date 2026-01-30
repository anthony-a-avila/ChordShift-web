import type { ChordNote, Progression } from "../App";

type BackendProgressionRow = {
  id: number;
  name: string | null;
  progression: {
    title?: string;
    notes: ChordNote[];
  };
  createdAt: string;
};

const DEFAULT_BASE_URL = "http://localhost:4000";

const getBaseUrl = (): string => {
  // Allow an override via env at build time, otherwise fall back
  // to the same localhost port the backend uses elsewhere.
  const fromEnv = (import.meta as any).env
    ?.VITE_BACKEND_URL as string | undefined;
  return fromEnv || DEFAULT_BASE_URL;
};

export async function saveProgressionToBackend(
  title: string,
  notes: ChordNote[],
): Promise<Progression> {
  const body = {
    name: title,
    progression: {
      title,
      notes,
    },
  };

  const response = await fetch(`${getBaseUrl()}/api/chordshift`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Failed to save progression: ${response.status}`);
  }

  const data = (await response.json()) as {
    id: number;
    name: string | null;
    progression: { title?: string; notes: ChordNote[] };
  };

  const effectiveTitle =
    data.progression.title ?? data.name ?? title;

  return {
    id: `prog-${data.id}`,
    backendId: data.id,
    title: effectiveTitle,
    notes: data.progression.notes,
  };
}

export async function fetchProgressionsFromBackend(): Promise<
  Progression[]
> {
  const response = await fetch(`${getBaseUrl()}/api/progressions`);
  if (!response.ok) {
    throw new Error(`Failed to fetch progressions: ${response.status}`);
  }

  const rows = (await response.json()) as BackendProgressionRow[];

  return rows.map((row) => {
    const effectiveTitle =
      row.progression.title ?? row.name ?? `Progression ${row.id}`;
    return {
      id: `prog-${row.id}`,
      backendId: row.id,
      title: effectiveTitle,
      notes: row.progression.notes ?? [],
    };
  });
}

export async function deleteProgressionFromBackend(
  backendId: number,
): Promise<void> {
  const response = await fetch(
    `${getBaseUrl()}/api/progressions/${backendId}`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok && response.status !== 404) {
    throw new Error(`Failed to delete progression: ${response.status}`);
  }
}

export async function updateProgressionTitleOnBackend(
  backendId: number,
  title: string,
): Promise<void> {
  const response = await fetch(
    `${getBaseUrl()}/api/progressions/${backendId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title }),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Failed to update progression title: ${response.status}`,
    );
  }
}
