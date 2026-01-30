import express from "express";
import cors from "cors";
import { db, initDb } from "./db.js";
import { shiftChord, type ChordDTO } from "./chordshift.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Initialize SQLite schema
initDb();

// Health check
app.get("/health", (_req: any, res: any) => {
  res.json({ status: "ok" });
});

// Receives a progression DTO, stores it, and returns the record.
app.post("/api/chordshift", (req: any, res: any) => {
  const { name, progression } = req.body ?? {};

  if (!progression) {
    return res.status(400).json({ error: "Missing progression payload" });
  }

  const progressionJson = JSON.stringify(progression);

  db.run(
    "INSERT INTO progressions (name, progression_json) VALUES (?, ?)",
    [name ?? null, progressionJson],
    function onInsert(err) {
      if (err) {
        console.error("Failed to insert progression", err);
        return res.status(500).json({ error: "Failed to save progression" });
      }

      res.status(201).json({
        id: this.lastID,
        name: name ?? null,
        progression,
      });
    },
  );
});

// List all saved progressions (for the Library page)
app.get("/api/progressions", (_req: any, res: any) => {
  db.all(
    "SELECT id, name, progression_json, created_at FROM progressions ORDER BY created_at DESC",
    (err, rows) => {
      if (err) {
        console.error("Failed to fetch progressions", err);
        return res
          .status(500)
          .json({ error: "Failed to fetch progressions" });
      }

      const parsed = rows.map((row: any) => ({
        id: row.id,
        name: row.name,
        progression: JSON.parse(row.progression_json),
        createdAt: row.created_at,
      }));

      return res.json(parsed);
    },
  );
});

// Update progression title (and keep JSON in sync) by id
app.put("/api/progressions/:id", (req: any, res: any) => {
  const rawId = req.params.id;
  const id = Number.parseInt(rawId, 10);
  const { title } = req.body ?? {};

  if (!Number.isFinite(id)) {
    return res.status(400).json({ error: "Invalid progression id" });
  }

  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ error: "Missing or invalid title" });
  }

  db.get(
    "SELECT progression_json FROM progressions WHERE id = ?",
    [id],
    (err, row: any) => {
      if (err) {
        console.error("Failed to load progression for update", err);
        return res
          .status(500)
          .json({ error: "Failed to load progression" });
      }

      if (!row) {
        return res.status(404).json({ error: "Progression not found" });
      }

      let progressionObj: any;
      try {
        progressionObj = JSON.parse(row.progression_json);
      } catch {
        progressionObj = {};
      }

      if (typeof progressionObj !== "object" || progressionObj === null) {
        progressionObj = {};
      }
      progressionObj.title = title.trim();

      const updatedJson = JSON.stringify(progressionObj);

      db.run(
        "UPDATE progressions SET name = ?, progression_json = ? WHERE id = ?",
        [title.trim(), updatedJson, id],
        function onUpdate(updateErr) {
          if (updateErr) {
            console.error("Failed to update progression title", updateErr);
            return res
              .status(500)
              .json({ error: "Failed to update progression" });
          }

          if (this.changes === 0) {
            return res
              .status(404)
              .json({ error: "Progression not found" });
          }

          return res.status(200).json({
            id,
            title: title.trim(),
          });
        },
      );
    },
  );
});

// Delete a saved progression by id
app.delete("/api/progressions/:id", (req: any, res: any) => {
  const rawId = req.params.id;
  const id = Number.parseInt(rawId, 10);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ error: "Invalid progression id" });
  }

  db.run(
    "DELETE FROM progressions WHERE id = ?",
    [id],
    function onDelete(err) {
      if (err) {
        console.error("Failed to delete progression", err);
        return res
          .status(500)
          .json({ error: "Failed to delete progression" });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: "Progression not found" });
      }

      return res.status(204).send();
    },
  );
});

// Shift a single chord using the TypeScript dissonance engine.
app.post("/api/shift-chord", (req: any, res: any) => {
  const body = req.body as Partial<ChordDTO> | undefined;
  if (!body) {
    return res.status(400).json({ error: "Missing request body" });
  }

  const {
    currentChord,
    prevChord,
    nextChord,
    key,
    dissonanceMetric,
    aggregationMethod,
  } = body;

  if (
    !currentChord ||
    !prevChord ||
    !nextChord ||
    typeof key !== "string" ||
    typeof dissonanceMetric !== "string" ||
    typeof aggregationMethod !== "string"
  ) {
    return res.status(400).json({ error: "Invalid ChordDTO payload" });
  }

  try {
    const dto: ChordDTO = {
      currentChord,
      prevChord,
      nextChord,
      key,
      dissonanceMetric,
      aggregationMethod:
        aggregationMethod as ChordDTO["aggregationMethod"],
    };

    // Debug logging so we can see exactly what the backend
    // receives and returns when you press SHIFT.
    // eslint-disable-next-line no-console
    console.log("shift-chord request:", JSON.stringify(dto));
    const result = shiftChord(dto);
    // eslint-disable-next-line no-console
    console.log("shift-chord response:", JSON.stringify(result));

    return res.json(result);
  } catch (err) {
    console.error("Failed to shift chord", err);
    return res
      .status(500)
      .json({ error: "Chord shifting failed on backend" });
  }
});

app.listen(port, () => {
  console.log(`ChordShift backend listening on http://localhost:${port}`);
});
