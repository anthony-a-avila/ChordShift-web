import React from "react";
import {
  getVolumeDb,
  playNotes,
  playPreviewNote,
  setVolumeDb as setGlobalVolumeDb,
  setWaveform as setGlobalWaveform,
  getWaveform,
  stopAllAudio,
  getTempoBpm,
  setTempoBpm,
  getSustainMs,
  setSustainMs,
  setCurrentKey,
} from "../audioEngine";
import type { ChordNote } from "../App";
import { shiftChordOnBackend, type AggregationMethod } from "../api/shiftChord";

interface Note {
  id: string;
  pitch: number; // 0-11 chromatic pitch class (C=0, C#=1, ..., B=11)
  row: number; // grid row index (0 = top)
  startTime: number; // grid column
  duration: number; // number of grid columns
}

// Key signatures with their note patterns (chromatic scale with enharmonic spellings)
const KEY_SIGNATURES = {
  "C": ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
  "C#": ["C#", "D", "D#", "E", "E#", "F#", "G", "G#", "A", "A#", "B", "B#"],
  "Db": ["Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B", "C"],
  "D": ["D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#"],
  "D#": ["D#", "E", "E#", "F#", "G", "G#", "A", "A#", "B", "B#", "C#", "D"],
  "Eb": ["Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B", "C", "Db", "D"],
  "E": ["E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#", "D", "D#"],
  "F": ["F", "F#", "G", "G#", "A", "A#", "B", "C", "C#", "D", "D#", "E"],
  "F#": ["F#", "G", "G#", "A", "A#", "B", "B#", "C#", "D", "D#", "E", "E#"],
  "Gb": ["Gb", "G", "Ab", "A", "Bb", "B", "C", "Db", "D", "Eb", "E", "F"],
  "G": ["G", "G#", "A", "A#", "B", "C", "C#", "D", "D#", "E", "F", "F#"],
  "G#": ["G#", "A", "A#", "B", "B#", "C#", "D", "D#", "E", "E#", "F#", "G"],
  "Ab": ["Ab", "A", "Bb", "B", "C", "Db", "D", "Eb", "E", "F", "Gb", "G"],
  "A": ["A", "A#", "B", "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#"],
  "A#": ["A#", "B", "B#", "C#", "D", "D#", "E", "E#", "F#", "G", "G#", "A"],
  "Bb": ["Bb", "B", "C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A"],
  "B": ["B", "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#"],
};

const KEY_NAMES = Object.keys(KEY_SIGNATURES) as Array<keyof typeof KEY_SIGNATURES>;

const GRID_ROWS = 12; // 12 notes (1 octave)
const GRID_COLS = 3; // 3 time divisions
const ROW_HEIGHT = 33.33; // 400px / 12 rows
const COL_WIDTH = 266.67; // (900px - 100px for keys) / 3 cols

// Physical piano key colors (true = black key, false = white key)
// These correspond to chromatic positions starting from C
const IS_BLACK_KEY = [false, true, false, true, false, false, true, false, true, false, true, false];
// Positions:        C     C#    D     D#    E     F     F#    G     G#    A     A#    B

// Map note names to their chromatic position from C (0-11)
const NOTE_TO_CHROMATIC: Record<string, number> = {
  "C": 0, "B#": 0,
  "C#": 1, "Db": 1,
  "D": 2,
  "D#": 3, "Eb": 3,
  "E": 4, "Fb": 4,
  "E#": 5, "F": 5,
  "F#": 6, "Gb": 6,
  "G": 7,
  "G#": 8, "Ab": 8,
  "A": 9,
  "A#": 10, "Bb": 10,
  "B": 11, "Cb": 11,
};

export function PianoRoll({
  isDarkMode,
  onNotesChange,
  notes: externalNotes,
  controlPanelBlur = 20,
  playbackPanelBlur = 4,
  onSaveProgression,
  onRegisterShiftHandler,
}: {
  isDarkMode: boolean;
  onNotesChange?: (notes: Note[]) => void;
  notes?: Note[];
  controlPanelBlur?: number;
  playbackPanelBlur?: number;
  onSaveProgression?: (notes: ChordNote[]) => void;
  onRegisterShiftHandler?: (handler: (columnIndex: number) => void) => void;
}) {
  const [notes, setNotes] = React.useState<Note[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [dragStart, setDragStart] = React.useState<{ row: number; col: number } | null>(null);
  const [dragCurrent, setDragCurrent] = React.useState<{ row: number; col: number } | null>(null);
  const [selectedKey, setSelectedKey] = React.useState<keyof typeof KEY_SIGNATURES>("C");
  const [hoveredNote, setHoveredNote] = React.useState<string | null>(null);
  const [dissonanceMetric, setDissonanceMetric] =
    React.useState<AggregationMethod>("maxIntervalOnly");
  const [dissonanceScoring, setDissonanceScoring] =
    React.useState<string>("default");
  const [waveform, setWaveform] = React.useState<OscillatorType>(getWaveform());
  const isSyncingRef = React.useRef(false);

  // Playback state
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [volumeDb, setVolumeDbState] = React.useState(getVolumeDb()); // global volume in dB (-inf..0)
  const volumeSliderRef = React.useRef<HTMLDivElement | null>(null);
  const [isVolumeDragging, setIsVolumeDragging] = React.useState(false);
  const [volumeInput, setVolumeInput] = React.useState(
    getVolumeDb() <= -50 ? "-inf" : `${Math.round(getVolumeDb())}`,
  );
  const [isVolumeEditing, setIsVolumeEditing] = React.useState(false);
  const [bpm, setBpm] = React.useState(getTempoBpm());
  const [bpmInput, setBpmInput] = React.useState(`${Math.round(getTempoBpm())}`);
  const [sustainMs, setSustainMsState] = React.useState(getSustainMs());
  const [sustainInput, setSustainInput] = React.useState(
    String(getSustainMs()),
  );
  const [isSaved, setIsSaved] = React.useState(false);

  // Sync external notes with internal state
  React.useEffect(() => {
    if (externalNotes !== undefined) {
      isSyncingRef.current = true;
      setNotes(
        externalNotes.map((note: any) => ({
          ...note,
          row:
            typeof note.row === "number"
              ? note.row
              : chromaticPitchToRow(note.pitch),
        })),
      );
      // Reset the flag after state update completes
      setTimeout(() => {
        isSyncingRef.current = false;
      }, 0);
    }
  }, [externalNotes]);

  // Helper: Convert row index to chromatic pitch based on selected key
  const rowToChromaticPitch = (row: number): number => {
    const noteIndex = (GRID_ROWS - 1 - row) % 12;
    const noteName = KEY_SIGNATURES[selectedKey][noteIndex];
    return NOTE_TO_CHROMATIC[noteName];
  };

  // Helper: Convert chromatic pitch to row index based on selected key
  const chromaticPitchToRow = (chromaticPitch: number): number => {
    // Find which index in the current key's signature matches this chromatic pitch
    const noteIndex = KEY_SIGNATURES[selectedKey].findIndex(
      (noteName) => NOTE_TO_CHROMATIC[noteName] === chromaticPitch
    );
    // Convert note index to row (rows go from top to bottom, notes go from high to low)
    return GRID_ROWS - 1 - noteIndex;
  };

  // Notify parent when notes change (but not when syncing from external notes)
  React.useEffect(() => {
    if (onNotesChange && !isSyncingRef.current) {
      onNotesChange(notes);
    }
  }, [notes, onNotesChange]);

  // Any change to the notes means the current progression is "unsaved" again
  React.useEffect(() => {
    setIsSaved(false);
  }, [notes]);

  // When the key changes, keep each note's pitch class the same but
  // recompute its row so the chord is visually reinterpreted in the
  // new key (for example, C–E–G in key C becomes visually E–G–C in
  // key E, while still using the same pitch classes).
  React.useEffect(() => {
    setNotes((prev) =>
      prev.map((note) => ({
        ...note,
        row: chromaticPitchToRow(note.pitch),
      })),
    );
  }, [selectedKey]);

  const formatVolumeDisplay = (db: number): string =>
    db <= -50 ? "-inf" : `${db.toFixed(0)}`;

  // Keep the text input in sync with the numeric volume when not actively editing
  React.useEffect(() => {
    if (!isVolumeEditing) {
      setVolumeInput(formatVolumeDisplay(volumeDb));
    }
  }, [volumeDb, isVolumeEditing]);

  // Keep global tempo and sustain in sync when state changes
  React.useEffect(() => {
    setTempoBpm(bpm);
  }, [bpm]);

  React.useEffect(() => {
    setSustainMs(sustainMs);
  }, [sustainMs]);

  const updateVolumeFromClientY = (clientY: number) => {
    const el = volumeSliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (rect.bottom - clientY) / rect.height; // 0 at bottom, 1 at top
    const clamped = Math.max(0, Math.min(1, ratio));
    const db = -60 + clamped * 60; // [-60, 0]
    const rounded = Math.round(db);
    setVolumeDbState(rounded);
    setGlobalVolumeDb(rounded);
  };

  React.useEffect(() => {
    if (!isVolumeDragging) return;

    const handleMove = (e: MouseEvent) => {
      e.preventDefault();
      updateVolumeFromClientY(e.clientY);
    };

    const handleUp = () => {
      setIsVolumeDragging(false);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [isVolumeDragging]);

  // Map a grid row to a preview pitch (semitone offset) for quick
  // audition. We keep this simple: use the chromatic pitch class
  // for the current key in the C4–B4 register.
  const getPreviewPitchForRow = (row: number): number => {
    const pitchClass = rowToChromaticPitch(row);
    return getPlaybackPitchForPitchClass(pitchClass);
  };

  // Build a pitch-class set (0–11) for a given grid column by
  // collecting all notes whose duration covers that column.
  const getPitchClassSetForColumn = (col: number): number[] => {
    const pcs = new Set<number>();
    for (const note of notes) {
      if (col >= note.startTime && col < note.startTime + note.duration) {
        pcs.add(note.pitch % 12);
      }
    }
    return Array.from(pcs).sort((a, b) => a - b);
  };

  // Use circular indexing so every chord has neighbors.
  const shiftChordAtColumn = React.useCallback(
    async (columnIndex: number) => {
    const totalCols = GRID_COLS;
    if (totalCols <= 0) return;

    const currentChord = getPitchClassSetForColumn(columnIndex);
    if (!currentChord.length) return;

    const prevIndex = (columnIndex - 1 + totalCols) % totalCols;
    const nextIndex = (columnIndex + 1) % totalCols;

    const prevChord = getPitchClassSetForColumn(prevIndex);
    const nextChord = getPitchClassSetForColumn(nextIndex);

    const dto = {
      currentChord,
      prevChord,
      nextChord,
      key: selectedKey,
      dissonanceMetric: dissonanceScoring,
      aggregationMethod:
        (dissonanceMetric as AggregationMethod) ?? "maxIntervalOnly",
    };

    try {
      const result = await shiftChordOnBackend(dto);
      const newPcSet = result.newChord ?? [];

      // Replace all notes that contribute to this column with the new pitch classes.
      setNotes((prevNotes) => {
        const remaining = prevNotes.filter(
          (n) =>
            !(
              columnIndex >= n.startTime &&
              columnIndex < n.startTime + n.duration
            ),
        );

        const newNotes: Note[] = newPcSet.map((pc) => ({
          id: `shift-${columnIndex}-${pc}-${Date.now()}`,
          pitch: pc,
          row: chromaticPitchToRow(pc),
          startTime: columnIndex,
          duration: 1,
        }));

        return [...remaining, ...newNotes];
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to shift chord", err);
    }
  },
  [
    notes,
    selectedKey,
    dissonanceScoring,
    dissonanceMetric,
    chromaticPitchToRow,
  ]);
  
  // Expose the shift handler to parent (e.g. PitchClassAnalysis) so that
  // existing per-column SHIFT buttons can invoke this logic.
  React.useEffect(() => {
    if (onRegisterShiftHandler) {
      onRegisterShiftHandler(shiftChordAtColumn);
    }
  }, [onRegisterShiftHandler, shiftChordAtColumn]);
  
  // Map a chromatic pitch class (0–11) to a playback semitone offset
  // using a key-dependent MIDI mapping. For each key:
  //   - for keys up to and including F, the tonic is placed in the 4th octave
  //   - for keys F#/Gb and above, the tonic is placed in the 3rd octave
  // This keeps everything in a comfortable register: C..F are higher,
  // F#/Gb..B are an octave lower (e.g., CEG in C => C4,E4,G4;
  // in F => G4,C5,E5; in F#/Gb => G3,C4,E4).
  const MIDI_C3 = 48;
  const MIDI_C4 = 60;

  const getPlaybackPitchForPitchClass = (pitchClass: number): number => {
    const tonicPitchClass = NOTE_TO_CHROMATIC[selectedKey];
    const highRegisterKeys: Array<keyof typeof KEY_SIGNATURES> = [
      "C",
      "C#",
      "Db",
      "D",
      "D#",
      "Eb",
      "E",
      "F",
    ];
    const baseForKey =
      highRegisterKeys.includes(selectedKey) ? MIDI_C4 : MIDI_C3;
    const keyRootMidi = baseForKey + tonicPitchClass;
    const delta = (pitchClass - tonicPitchClass + 12) % 12; // 0–11 above tonic
    const midi = keyRootMidi + delta;
    return midi - MIDI_C4; // semitone offset from C4
  };

  const handlePlay = () => {
    if (!notes.length) {
      return;
    }

    if (isPlaying) {
      stopAllAudio();
      setIsPlaying(false);
      return;
    }
    // Derive playback pitches from the *current grid rows* using the
    // same key‑dependent MIDI mapping as the previews. This ties
    // playback directly to the visible inversion on the piano roll.
    const playbackNotes = notes.map((note) => ({
      pitch: getPlaybackPitchForPitchClass(
        rowToChromaticPitch(note.row),
      ),
      startTime: note.startTime,
      duration: note.duration,
    }));

    playNotes(playbackNotes, {
      waveform,
      onStop: () => {
        setIsPlaying(false);
      },
    });

    setIsPlaying(true);
  };

  const commitVolumeInput = () => {
    const raw = volumeInput.trim().toLowerCase();

    // Empty or "-inf" leaves the volume unchanged and just resets display
    if (raw === "" || raw === "-inf") {
      setVolumeInput(formatVolumeDisplay(volumeDb));
      return;
    }

    const numericStr = raw.endsWith("db") ? raw.slice(0, -2).trim() : raw;
    const parsed = parseFloat(numericStr);

    if (Number.isNaN(parsed)) {
      // Invalid input – revert to current value
      setVolumeInput(formatVolumeDisplay(volumeDb));
      return;
    }

    let clamped = parsed;
    if (clamped > 0) clamped = 0;
    if (clamped < -60) clamped = -60;
    const rounded = Math.round(clamped);

    setVolumeDbState(rounded);
    setGlobalVolumeDb(rounded);
    setVolumeInput(formatVolumeDisplay(rounded));
  };

  const handleMouseDown = (row: number, col: number) => {
    // Check if clicking on existing note in this row/column to delete it
    const clickedNote = notes.find(
      (note) =>
        note.row === row &&
        col >= note.startTime &&
        col < note.startTime + note.duration,
    );
    if (clickedNote) {
      setNotes(notes.filter((n) => n.id !== clickedNote.id));
    } else {
      // Audition the note being added.
      playPreviewNote(getPreviewPitchForRow(row));
      setIsDragging(true);
      setDragStart({ row, col });
      setDragCurrent({ row, col });
    }
  };

  const handleMouseMove = (row: number, col: number) => {
    if (isDragging && dragStart) {
      setDragCurrent({ row: dragStart.row, col });
    }
  };

  const handleMouseUp = () => {
    if (isDragging && dragStart && dragCurrent) {
      const startCol = Math.min(dragStart.col, dragCurrent.col);
      const endCol = Math.max(dragStart.col, dragCurrent.col);
      const duration = endCol - startCol + 1;
      const chromaticPitch = rowToChromaticPitch(dragStart.row);

      const newNote: Note = {
        id: `note-${Date.now()}`,
        pitch: chromaticPitch, // Store chromatic pitch, not row
        row: dragStart.row,
        startTime: startCol,
        duration: duration,
      };

      setNotes([...notes, newNote]);
    }
    setIsDragging(false);
    setDragStart(null);
    setDragCurrent(null);
  };

  React.useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseUp = () => {
        handleMouseUp();
      };
      window.addEventListener("mouseup", handleGlobalMouseUp);
      return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
    }
  }, [isDragging]);

  // Calculate preview note dimensions
  const previewNote = isDragging && dragStart && dragCurrent
    ? {
        row: dragStart.row,
        startTime: Math.min(dragStart.col, dragCurrent.col),
        duration: Math.abs(dragCurrent.col - dragStart.col) + 1,
      }
    : null;

  const keyList = Object.keys(KEY_SIGNATURES) as Array<keyof typeof KEY_SIGNATURES>;

  // Keep global waveform in sync with the selector
  React.useEffect(() => {
    setGlobalWaveform(waveform);
  }, [waveform]);

  return (
    <>
      {/* Left sidebar controls - vertical layout */}
      <div
        className={`absolute top-[218px] w-[260px] border-2 p-2 transition-all z-10 ${
          isDarkMode ? "border-white" : "border-black"
        }`}
        style={{
          left: -170,
          backgroundColor: isDarkMode
            ? "rgba(26, 26, 26, 0.3)"
            : "rgba(255, 255, 255, 0.3)",
          backdropFilter: `blur(${controlPanelBlur}px)`,
          WebkitBackdropFilter: `blur(${controlPanelBlur}px)`,
        }}
      >
        <div className="space-y-4">
          {/* Key selector dropdown */}
          <div className="flex flex-col gap-1">
            <label 
              className={`font-['Jost'] text-[14px] transition-colors ${
                isDarkMode ? 'text-white' : 'text-[#0a0a0a]'
              }`}
            >
              Key
            </label>
            <select
              value={selectedKey}
              onChange={(e) => {
                const newKey = e.target.value as keyof typeof KEY_SIGNATURES;
                setSelectedKey(newKey);
                setCurrentKey(newKey);
              }}
              className={`w-full px-3 py-1 border-2 font-['Jost'] text-[14px] cursor-pointer transition-all focus:outline-none ${
                isDarkMode 
                  ? 'bg-[#1a1a1a] text-white border-white' 
                  : 'bg-white text-[#0a0a0a] border-black'
              }`}
            >
              {KEY_NAMES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* Dissonance Profile dropdown (now first) */}
          <div className="flex flex-col gap-1">
            <label 
              className={`font-['Jost'] text-[14px] transition-colors ${
                isDarkMode ? 'text-white' : 'text-[#0a0a0a]'
              }`}
            >
              Dissonance Profile
            </label>
            <select
              value={dissonanceScoring}
              onChange={(e) => setDissonanceScoring(e.target.value)}
              className={`w-full px-3 py-1 border-2 font-['Jost'] text-[14px] cursor-pointer transition-all focus:outline-none ${
                isDarkMode 
                  ? 'bg-[#1a1a1a] text-white border-white' 
                  : 'bg-white text-[#0a0a0a] border-black'
              }`}
            >
              <option value="default">Default</option>
              <option value="circle_of_fifths">Circle of Fifths</option>
              <option value="custom_plimit">Custom P-Limit</option>
              <option value="lo_med_hi">Low/Med/High</option>
              <option value="each_unique">Each Unique</option>
              <option value="ohio">Ohio</option>
            </select>
          </div>

          {/* Aggregation Method dropdown (now second) */}
          <div className="flex flex-col gap-1">
            <label 
              className={`font-['Jost'] text-[14px] transition-colors ${
                isDarkMode ? 'text-white' : 'text-[#0a0a0a]'
              }`}
            >
              Aggregation Method
            </label>
            <select
              value={dissonanceMetric}
              onChange={(e) => setDissonanceMetric(e.target.value)}
              className={`w-full px-3 py-1 border-2 font-['Jost'] text-[14px] cursor-pointer transition-all focus:outline-none ${
                isDarkMode 
                  ? 'bg-[#1a1a1a] text-white border-white' 
                  : 'bg-white text-[#0a0a0a] border-black'
              }`}
            >
              <option value="maxIntervalOnly">Max Interval Only</option>
              <option value="maxIntervalFullness">Max Interval + Fullness</option>
              <option value="intervalVectorMatching">Interval Vector Matching</option>
            </select>
          </div>

          {/* Waveform selector */}
          <div className="flex flex-col gap-1">
            <label
              className={`font-['Jost'] text-[14px] transition-colors ${
                isDarkMode ? "text-white" : "text-[#0a0a0a]"
              }`}
            >
              Waveform
            </label>
            <select
              value={waveform}
              onChange={(e) => setWaveform(e.target.value as OscillatorType)}
              className={`w-full px-3 py-1 border-2 font-['Jost'] text-[14px] cursor-pointer transition-all focus:outline-none ${
                isDarkMode
                  ? "bg-[#1a1a1a] text-white border-white"
                  : "bg-white text-[#0a0a0a] border-black"
              }`}
            >
              <option value="sine">Sine</option>
              <option value="square">Square</option>
              <option value="triangle">Triangle</option>
              <option value="sawtooth">Sawtooth</option>
            </select>
          </div>

          {/* Playback sustain control */}
          <div className="flex flex-col gap-1">
            <label
              className={`font-['Jost'] text-[14px] transition-colors ${
                isDarkMode ? "text-white" : "text-[#0a0a0a]"
              }`}
            >
              Sustain
            </label>
            <div className="flex items-center justify-start gap-1">
              <input
                type="text"
                value={sustainInput}
                onChange={(e) => setSustainInput(e.target.value)}
                onFocus={(e) => {
                  // Auto-select so typing replaces, but selection highlight is hidden via CSS
                  requestAnimationFrame(() => e.target.select());
                }}
                onBlur={() => {
                  const raw = sustainInput.trim();
                  const parsed = parseInt(raw, 10);
                  if (Number.isNaN(parsed)) {
                    setSustainInput(String(sustainMs));
                    return;
                  }
                  // Clamp sustain between 0ms and 5000ms
                  const clamped = Math.min(Math.max(parsed, 0), 5000);
                  setSustainMsState(clamped);
                  setSustainInput(String(clamped));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    (e.target as HTMLInputElement).blur();
                  } else if (e.key === "Escape") {
                    setSustainInput(String(sustainMs));
                  }
                }}
                className={`bg-transparent px-2 py-0 border-b border-dashed font-['Jost'] text-[14px] text-right outline-none transition-shadow text-input-halo ${
                  isDarkMode
                    ? "text-white border-white"
                    : "text-[#0a0a0a] border-black"
                }`}
                style={{
                  // Ensure enough room for up to 4 digits (0–5000) plus padding
                  width: `${Math.max(sustainInput.length + 2, 6)}ch`,
                }}
              />
              <span
                className={`text-[12px] font-['Jost'] ${
                  isDarkMode ? "text-white" : "text-[#0a0a0a]"
                }`}
              >
                ms
              </span>
            </div>
          </div>

          {/* BPM control */}
          <div className="flex flex-col gap-1">
            <label
              className={`font-['Jost'] text-[14px] transition-colors ${
                isDarkMode ? "text-white" : "text-[#0a0a0a]"
              }`}
            >
              BPM
            </label>
            <input
              type="text"
              value={bpmInput}
              onChange={(e) => setBpmInput(e.target.value)}
              onFocus={(e) => {
                // Auto-select so typing replaces, but selection highlight is hidden via CSS
                requestAnimationFrame(() => e.target.select());
              }}
              onBlur={() => {
                const raw = bpmInput.trim();
                const parsed = parseInt(raw, 10);
                if (Number.isNaN(parsed)) {
                  setBpmInput(String(Math.round(bpm)));
                  return;
                }
                const clamped = Math.min(Math.max(parsed, 20), 300);
                setBpm(clamped);
                setBpmInput(String(clamped));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  (e.target as HTMLInputElement).blur();
                } else if (e.key === "Escape") {
                  setBpmInput(String(Math.round(bpm)));
                }
              }}
              className={`bg-transparent px-2 py-0 border-b border-dashed font-['Jost'] text-[14px] text-right outline-none transition-shadow text-input-halo ${
                isDarkMode
                  ? "text-white border-white"
                  : "text-[#0a0a0a] border-black"
              }`}
              style={{
                width: `${Math.max(bpmInput.length, 3) + 2}ch`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Save Progression button - top right */}
      <button
        className={`absolute right-[90px] top-[178px] px-6 py-2 border-2 font-['Jost'] text-[16px] transition-all hover:opacity-80 rounded ${
          isDarkMode
            ? "bg-[#1a1a1a] text-white border-white"
            : "bg-white text-black border-black"
        }`}
        style={{
          backgroundColor: isDarkMode
            ? 'rgba(26, 26, 26, 0.3)'
            : 'rgba(255, 255, 255, 0.3)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
        onClick={() => {
          if (onSaveProgression && notes.length) {
            // Capture the *current* voicing by converting the
            // visible grid row + key into the actual playback
            // pitch used by the audio engine, and persist the
            // grid row so the Library mini‑piano roll matches.
            const chordNotes: ChordNote[] = notes.map(
              ({ id, row, startTime, duration }) => {
                const pitchClass = rowToChromaticPitch(row);
                const playbackPitch =
                  getPlaybackPitchForPitchClass(pitchClass);
                return {
                  id,
                  pitch: playbackPitch,
                  row,
                  startTime,
                  duration,
                };
              },
            );
            onSaveProgression(chordNotes);
            setIsSaved(true);
          }
        }}
      >
        {isSaved ? "Saved ✓" : "Save Progression"}
      </button>

      {/* Piano Roll Grid */}
      <div 
        className={`absolute left-[90px] top-[218px] w-[900px] h-[400px] border-2 transition-colors overflow-hidden ${
          isDarkMode ? 'bg-white border-white' : 'bg-white border-black'
        }`}
      >
        {/* Piano keys on the left */}
        <div className="absolute left-0 top-0 w-[100px] h-full">
          {Array.from({ length: GRID_ROWS }).map((_, idx) => {
            const noteIndex = (GRID_ROWS - 1 - idx) % 12;
            const noteName = KEY_SIGNATURES[selectedKey][noteIndex];
            const chromaticPosition = NOTE_TO_CHROMATIC[noteName];
            const isBlackKey = IS_BLACK_KEY[chromaticPosition];
            
            return (
              <div
                key={idx}
                className={`absolute left-0 w-full flex items-center justify-center text-[12px] font-['Jost'] border-b cursor-pointer select-none ${
                  isBlackKey
                    ? "bg-[#1a1a1a] text-white border-[#666666]"
                    : "bg-white text-[#0a0a0a] border-[#cbd5e1]"
                }`}
                style={{
                  top: `${idx * ROW_HEIGHT}px`,
                  height: `${ROW_HEIGHT}px`,
                }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  playPreviewNote(getPreviewPitchForRow(idx));
                }}
              >
                {noteName}
              </div>
            );
          })}
        </div>

        {/* Grid area */}
        <div className="absolute left-[100px] top-0 right-0 h-full">
          {/* Horizontal grid lines */}
          {Array.from({ length: GRID_ROWS }).map((_, idx) => (
            <div
              key={`h-${idx}`}
              className="absolute left-0 right-0 border-b border-[#e5e5e5]"
              style={{
                top: `${(idx + 1) * ROW_HEIGHT}px`,
              }}
            />
          ))}

          {/* Vertical grid lines */}
          {Array.from({ length: GRID_COLS + 1 }).map((_, idx) => (
            <div
              key={`v-${idx}`}
              className="absolute top-0 bottom-0 border-r border-[#e5e5e5]"
              style={{
                left: `${idx * COL_WIDTH}px`,
              }}
            />
          ))}

          {/* Interactive cells */}
          {Array.from({ length: GRID_ROWS }).map((_, rowIdx) =>
            Array.from({ length: GRID_COLS }).map((_, colIdx) => {
              const hasNote = notes.some(
                (note) =>
                  note.row === rowIdx &&
                  colIdx >= note.startTime &&
                  colIdx < note.startTime + note.duration,
              );
              
              return (
                <div
                  key={`cell-${rowIdx}-${colIdx}`}
                  className="absolute hover:bg-black/10 transition-colors"
                  style={{
                    top: `${rowIdx * ROW_HEIGHT}px`,
                    left: `${colIdx * COL_WIDTH}px`,
                    width: `${COL_WIDTH}px`,
                    height: `${ROW_HEIGHT}px`,
                    cursor: hasNote 
                      ? `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cline x1='6' y1='12' x2='18' y2='12' stroke='black' stroke-width='2.5' stroke-linecap='round'/%3E%3C/svg%3E") 12 12, pointer`
                      : 'crosshair',
                  }}
                  onMouseDown={() => handleMouseDown(rowIdx, colIdx)}
                  onMouseEnter={() => isDragging && handleMouseMove(rowIdx, colIdx)}
                />
              );
            })
          )}

          {/* Render placed notes */}
          {notes.map((note) => {
            const row = note.row;
            return (
              <div
                key={note.id}
                className="absolute transition-all hover:opacity-80 bg-black"
                style={{
                  top: `${row * ROW_HEIGHT + 2}px`,
                  left: `${note.startTime * COL_WIDTH + 1}px`,
                  width: `${note.duration * COL_WIDTH - 2}px`,
                  height: `${ROW_HEIGHT - 4}px`,
                  cursor: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cline x1='6' y1='12' x2='18' y2='12' stroke='white' stroke-width='2' stroke-linecap='butt'/%3E%3C/svg%3E") 12 12, pointer`,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setNotes(notes.filter((n) => n.id !== note.id));
                }}
                title={`${KEY_SIGNATURES[selectedKey].find(name => NOTE_TO_CHROMATIC[name] === note.pitch)} - Click to delete`}
              />
            );
          })}

          {/* Render preview note while dragging */}
          {previewNote && (() => {
            const row = previewNote.row;
            return (
              <div
                className="absolute pointer-events-none bg-black/50"
                style={{
                  top: `${row * ROW_HEIGHT + 2}px`,
                  left: `${previewNote.startTime * COL_WIDTH + 1}px`,
                  width: `${previewNote.duration * COL_WIDTH - 2}px`,
                  height: `${ROW_HEIGHT - 4}px`,
                }}
              />
            );
          })()}
        </div>
      </div>

      {/* Playback & volume controls on the right side of the piano roll */}
      <div
        className={`absolute top-[218px] flex flex-col gap-3 border-2 px-2 items-center transition-colors ${
          isDarkMode
            ? "bg-[#1a1a1a]/70 border-white text-white"
            : "bg-white/80 border-black text-[#0a0a0a]"
        }`}
        style={{
          left: 90 + 900 + 40, // piano roll left + width + margin
          width: 80,
          borderWidth: 3,
          paddingTop: 10,
          paddingBottom: 18,
          backdropFilter: `blur(${playbackPanelBlur}px)`,
          WebkitBackdropFilter: `blur(${playbackPanelBlur}px)`,
        }}
      >
        <button
          className={`flex items-center justify-center border font-['Jost'] text-[20px] leading-none transition-all hover:opacity-80 ${
            isDarkMode ? "bg-[#1a1a1a] border-white" : "bg-white border-black"
          }`}
          style={{
            width: 56,
            height: 56,
            marginBottom: 8,
          }}
          onClick={handlePlay}
          disabled={!notes.length}
        >
          ▶
        </button>

        <div className="w-full flex flex-col items-center justify-center gap-2">
          <div className="relative flex items-center justify-center h-[180px]">
            <div
              ref={volumeSliderRef}
              className="volume-slider"
              onMouseDown={(e) => {
                e.preventDefault();
                setIsVolumeDragging(true);
                updateVolumeFromClientY(e.clientY);
              }}
            >
              <div className="volume-slider-track" />
              <div
                className="volume-slider-track-active"
                style={{
                  bottom: `${((volumeDb + 60) / 60) * 100}%`,
                }}
              />
              <div
                className="volume-slider-thumb"
                style={{
                  bottom: `${((volumeDb + 60) / 60) * 100}%`,
                }}
              />
            </div>
          </div>
          <div className="text-[12px] font-['Jost']">
            <div className="flex items-center justify-center gap-1">
              <input
                className={`bg-transparent text-center outline-none border-b border-dashed transition-shadow text-input-halo ${
                  isDarkMode
                    ? "border-white text-white"
                    : "border-black text-[#0a0a0a]"
                }`}
                style={{
                  width: `${Math.max(volumeInput.length, 2) + 1}ch`,
                }}
                value={volumeInput}
                onChange={(e) => setVolumeInput(e.target.value)}
                onFocus={(e) => {
                  setIsVolumeEditing(true);
                  // Auto-select so typing replaces, but selection highlight is hidden via CSS
                  requestAnimationFrame(() => e.target.select());
                }}
                onBlur={() => {
                  setIsVolumeEditing(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    commitVolumeInput();
                    setIsVolumeEditing(false);
                    (e.target as HTMLInputElement).blur();
                  } else if (e.key === "Escape") {
                    setVolumeInput(formatVolumeDisplay(volumeDb));
                    setIsVolumeEditing(false);
                    (e.target as HTMLInputElement).blur();
                  }
                }}
              />
              {volumeInput !== "-inf" && <span>db</span>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
