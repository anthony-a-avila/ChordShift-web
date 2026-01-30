import React from "react";
import { playNotes, stopAllAudio, getCurrentKey } from "../audioEngine";

interface Note {
  id: string;
  pitch: number;
  row?: number;
  startTime: number;
  duration: number;
}

interface PitchClassAnalysisProps {
  notes: Note[];
  isDarkMode: boolean;
  glassBlur: number;
  controlsBlur: number;
  onClearColumn?: (column: number) => void;
  onShiftColumn?: (column: number) => void;
}

// These helpers mirror the mapping logic in PianoRoll so that
// column playback uses the same key-dependent voicing.
const GRID_ROWS = 12;

const KEY_SIGNATURES = {
  C: ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
  "C#": ["C#", "D", "D#", "E", "E#", "F#", "G", "G#", "A", "A#", "B", "B#"],
  Db: ["Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B", "C"],
  D: ["D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#"],
  "D#": ["D#", "E", "E#", "F#", "G", "G#", "A", "A#", "B", "B#", "C#", "D"],
  Eb: ["Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B", "C", "Db", "D"],
  E: ["E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#", "D", "D#"],
  F: ["F", "F#", "G", "G#", "A", "A#", "B", "C", "C#", "D", "D#", "E"],
  "F#": ["F#", "G", "G#", "A", "A#", "B", "B#", "C#", "D", "D#", "E", "E#"],
  Gb: ["Gb", "G", "Ab", "A", "Bb", "B", "C", "Db", "D", "Eb", "E", "F"],
  G: ["G", "G#", "A", "A#", "B", "C", "C#", "D", "D#", "E", "F", "F#"],
  "G#": ["G#", "A", "A#", "B", "B#", "C#", "D", "D#", "E", "E#", "F#", "G"],
  Ab: ["Ab", "A", "Bb", "B", "C", "Db", "D", "Eb", "E", "F", "Gb", "G"],
  A: ["A", "A#", "B", "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#"],
  "A#": ["A#", "B", "B#", "C#", "D", "D#", "E", "E#", "F#", "G", "G#", "A"],
  Bb: ["Bb", "B", "C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A"],
  B: ["B", "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#"],
} as const;

const NOTE_TO_CHROMATIC: Record<string, number> = {
  C: 0,
  "B#": 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  "E#": 5,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

const MIDI_C3 = 48;
const MIDI_C4 = 60;

const rowToChromaticPitchForKey = (
  row: number,
  key: keyof typeof KEY_SIGNATURES,
): number => {
  const noteIndex = (GRID_ROWS - 1 - row) % 12;
  const noteName = KEY_SIGNATURES[key][noteIndex];
  return NOTE_TO_CHROMATIC[noteName];
};

const getPlaybackPitchForPitchClass = (
  pitchClass: number,
  key: keyof typeof KEY_SIGNATURES,
): number => {
  const tonicPitchClass = NOTE_TO_CHROMATIC[key];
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
  const baseForKey = highRegisterKeys.includes(key) ? MIDI_C4 : MIDI_C3;
  const keyRootMidi = baseForKey + tonicPitchClass;
  const delta = (pitchClass - tonicPitchClass + 12) % 12;
  const midi = keyRootMidi + delta;
  return midi - MIDI_C4;
};

// Calculate pitch class set from notes in a column
function getPitchClassSet(
  notes: Note[],
  column: number,
): number[] {
  const pitchClasses = new Set<number>();
  notes.forEach((note) => {
    if (
      column >= note.startTime &&
      column < note.startTime + note.duration
    ) {
      // note.pitch already represents the chromatic pitch class (0-11, where C=0)
      pitchClasses.add(note.pitch);
    }
  });
  return Array.from(pitchClasses).sort((a, b) => a - b);
}

// Calculate prime form (normal form starting with 0)
function getPrimeForm(pitchClasses: number[]): number[] {
  if (pitchClasses.length === 0) return [];
  if (pitchClasses.length === 1) return [0];

  // Generate all rotations
  const rotations: number[][] = [];
  for (let i = 0; i < pitchClasses.length; i++) {
    const rotation = pitchClasses
      .slice(i)
      .concat(pitchClasses.slice(0, i));
    // Normalize to start at 0
    const normalized = rotation.map(
      (pc) => (pc - rotation[0] + 12) % 12,
    );
    rotations.push(normalized);
  }

  // Find the most compact form
  let bestForm = rotations[0];
  let bestSpan = bestForm[bestForm.length - 1];

  for (const rotation of rotations) {
    const span = rotation[rotation.length - 1];
    if (span < bestSpan) {
      bestForm = rotation;
      bestSpan = span;
    } else if (span === bestSpan) {
      // If spans are equal, compare from the end
      for (let i = rotation.length - 1; i >= 0; i--) {
        if (rotation[i] < bestForm[i]) {
          bestForm = rotation;
          break;
        } else if (rotation[i] > bestForm[i]) {
          break;
        }
      }
    }
  }

  return bestForm;
}

// Calculate interval vector
function getIntervalVector(pitchClasses: number[]): number[] {
  const vector = [0, 0, 0, 0, 0, 0]; // ic1 through ic6

  for (let i = 0; i < pitchClasses.length; i++) {
    for (let j = i + 1; j < pitchClasses.length; j++) {
      const interval = Math.abs(
        pitchClasses[j] - pitchClasses[i],
      );
      const ic = Math.min(interval, 12 - interval);
      if (ic >= 1 && ic <= 6) {
        vector[ic - 1]++;
      }
    }
  }

  return vector;
}

// Clock diagram component
function ClockDiagram({
  pitchClasses,
  isDarkMode,
}: {
  pitchClasses: number[];
  isDarkMode: boolean;
}) {
  const size = 180;
  const centerX = size / 2;
  const centerY = size / 2;
  const radius = size / 2 - 20;

  // Calculate positions for 12 pitch classes (starting at 0 = top)
  const positions = Array.from({ length: 12 }, (_, i) => {
    const angle = (i * 30 - 90) * (Math.PI / 180); // Start at top (0 = 12 o'clock), go clockwise
    return {
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
      pc: i,
    };
  });

  const pitchSet = new Set(pitchClasses);

  return (
    <svg width={size} height={size}>
      {/* Circle */}
      <circle
        cx={centerX}
        cy={centerY}
        r={radius}
        fill="none"
        stroke={isDarkMode ? "#ffffff" : "#aaa"}
        strokeWidth="1"
      />

      {/* Lines connecting adjacent pitch classes on perimeter */}
      {pitchClasses.length > 1 &&
        pitchClasses.map((pc1, i) => {
          const pc2 =
            pitchClasses[(i + 1) % pitchClasses.length];
          const pos1 = positions[pc1];
          const pos2 = positions[pc2];
          return (
            <line
              key={`line-${pc1}-${pc2}`}
              x1={pos1.x}
              y1={pos1.y}
              x2={pos2.x}
              y2={pos2.y}
              stroke={isDarkMode ? "#ffffff" : "#000000"}
              strokeWidth="2"
            />
          );
        })}

      {/* Pitch class points */}
      {positions.map((pos) => (
        <g key={`point-${pos.pc}`}>
          {pitchSet.has(pos.pc) ? (
            <circle
              cx={pos.x}
              cy={pos.y}
              r={6}
              fill={isDarkMode ? "#ffffff" : "#000000"}
            />
          ) : (
            <circle
              cx={pos.x}
              cy={pos.y}
              r={3}
              fill="none"
              stroke={isDarkMode ? "#ffffff" : "#000000"}
              strokeWidth="1"
            />
          )}
        </g>
      ))}
    </svg>
  );
}

// Histogram component for interval classes
function IntervalHistogram({
  intervalVector,
  isDarkMode,
}: {
  intervalVector: number[];
  isDarkMode: boolean;
}) {
  const maxValue = Math.max(...intervalVector, 1);
  const chartHeight = 180;
  const barMaxHeight = 140;
  const bottomPadding = 20; // space for ic labels

  // Generate gridlines for each integer value from maxValue down to 0
  const gridValues = Array.from(
    { length: maxValue + 1 },
    (_, i) => maxValue - i,
  );

  return (
    <div
      className="relative px-2 pb-2"
      style={{ height: `${chartHeight}px` }}
    >
      {/* Y-axis grid lines and labels - positioned to align with bars */}
      <div
        className="absolute pointer-events-none"
        style={{
          left: 0,
          right: "4px",
          bottom: `${bottomPadding}px`,
          height: `${barMaxHeight}px`,
        }}
      >
        {gridValues.map((value) => {
          // Calculate from bottom: value 0 is at bottom (barMaxHeight), maxValue is at top (0)
          const yPosition =
            ((maxValue - value) / maxValue) * barMaxHeight;
          return (
            <div
              key={value}
              className="absolute left-0 right-0"
              style={{
                bottom: `${barMaxHeight - yPosition}px`,
              }}
            >
              <div
                className={`absolute left-0 right-0 border-t ${
                  isDarkMode
                    ? "border-white/50"
                    : "border-black/40"
                }`}
              />
              <span
                className={`absolute text-right text-[9px] font-['Jost'] ${
                  isDarkMode ? "text-white" : "text-[#444]"
                }`}
                style={{
                  right: "calc(100% + 2px)",
                  transform: "translateY(-50%)",
                }}
              >
                {value}
              </span>
            </div>
          );
        })}
      </div>

      {/* Bars */}
      <div
        className="absolute left-0 right-0 flex items-end gap-1 px-2"
        style={{
          bottom: `${bottomPadding}px`,
          height: `${barMaxHeight}px`,
        }}
      >
        {intervalVector.map((count, i) => (
          <div
            key={i}
            className="flex-1 flex flex-col items-center justify-end"
            style={{ height: "100%" }}
          >
            <div
              className={`w-full transition-all relative ${
                isDarkMode ? "bg-[#ddd]" : "bg-[#777]"
              }`}
              style={{
                height: `${(count / maxValue) * barMaxHeight}px`,
              }}
            >
              {/* Value label on top of bar */}
              {count > 0 && (
                <span
                  className={`absolute -top-3 left-1/2 -translate-x-1/2 text-[9px] font-['Jost'] whitespace-nowrap ${
                    isDarkMode ? "text-white" : "text-black"
                  }`}
                >
                  {count}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* IC labels below the zero line */}
      <div className="absolute bottom-0 left-0 right-0 flex gap-1 px-2">
        {intervalVector.map((_, i) => (
          <div key={i} className="flex-1 flex justify-center">
            <span
              className={`text-[10px] font-['Jost'] ${
                isDarkMode ? "text-white" : "text-[#444]"
              }`}
            >
              ic{i + 1}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Individual column analysis
function ColumnAnalysis({
  notes,
  column,
  isDarkMode,
  glassBlur,
  controlsBlur,
  onClearColumn,
  onShiftColumn,
}: {
  notes: Note[];
  column: number;
  isDarkMode: boolean;
  glassBlur: number;
  controlsBlur: number;
  onClearColumn?: (column: number) => void;
  onShiftColumn?: (column: number) => void;
}) {
  const pitchClasses = getPitchClassSet(notes, column);
  const primeForm = getPrimeForm(pitchClasses);
  const intervalVector = getIntervalVector(pitchClasses);

  const [isPlaying, setIsPlaying] = React.useState(false);

  const handlePlayColumn = () => {
    // Notes that are sounding during this column
    const activeNotes = notes.filter(
      (note) =>
        column >= note.startTime &&
        column < note.startTime + note.duration,
    );

    if (!activeNotes.length) return;

    if (isPlaying) {
      stopAllAudio();
      setIsPlaying(false);
      return;
    }

    // Use the same key-dependent row→pitch mapping as the main
    // piano roll so column playback reflects the current key and
    // visible inversion.
    const currentKeyName =
      (getCurrentKey() as keyof typeof KEY_SIGNATURES) || "C";

    const playbackNotes = activeNotes.map((note) => {
      let pitchClass: number;
      if (typeof note.row === "number") {
        pitchClass = rowToChromaticPitchForKey(
          note.row,
          currentKeyName,
        );
      } else {
        pitchClass = note.pitch % 12;
      }

      return {
        pitch: getPlaybackPitchForPitchClass(
          pitchClass,
          currentKeyName,
        ),
        startTime: 0,
        duration: 1,
      };
    });

    // Normalize to a single column starting at time 0
    playNotes(playbackNotes, {
      onStop: () => setIsPlaying(false),
    });

    setIsPlaying(true);
  };

  // Position: align with each piano roll column
  const leftPosition = 90 + 100 + column * 266.67; // 90px offset + 100px keys + column width

  return (
    <>
      {/* Control buttons */}
      <div
        className={`absolute top-[638px] w-[250px] border-2 p-4 transition-all ${
          isDarkMode ? "border-white" : "border-black"
        }`}
        style={{
          left: `${leftPosition}px`,
          backgroundColor: isDarkMode
            ? "rgba(26, 26, 26, 0.3)"
            : "rgba(255, 255, 255, 0.3)",
          backdropFilter: `blur(${controlsBlur}px)`,
          WebkitBackdropFilter: `blur(${controlsBlur}px)`,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            className={`w-8 h-8 border flex items-center justify-center transition-all hover:opacity-80 ${
              isDarkMode
                ? "bg-[#1a1a1a] text-white border-white"
                : "bg-white text-black border-black"
            }`}
            onClick={handlePlayColumn}
          >
            {isPlaying ? "■" : "▶"}
          </button>
          <button
            className={`px-3 py-1 border font-['Jost'] text-[12px] transition-all hover:opacity-80 ${
              isDarkMode
                ? "bg-[#1a1a1a] text-white border-white"
                : "bg-white text-black border-black"
            }`}
            onClick={() => {
              if (onShiftColumn) {
                onShiftColumn(column);
              }
            }}
          >
            SHIFT
          </button>
          <button
            className={`px-3 py-1 border font-['Jost'] text-[12px] transition-all hover:opacity-80 ${
              isDarkMode
                ? "bg-[#1a1a1a] text-white border-white"
                : "bg-white text-black border-black"
            }`}
            onClick={() => {
              if (onClearColumn) {
                onClearColumn(column);
              }
            }}
          >
            CLEAR
          </button>
        </div>
      </div>

      {/* Analysis box */}
      <div
        className={`absolute top-[710px] w-[250px] border-2 p-4 transition-all ${
          isDarkMode ? "border-white" : "border-black"
        }`}
        style={{
          left: `${leftPosition}px`,
          backgroundColor: isDarkMode
            ? "rgba(26, 26, 26, 0.3)"
            : "rgba(255, 255, 255, 0.3)",
          backdropFilter: `blur(${glassBlur}px)`,
          WebkitBackdropFilter: `blur(${glassBlur}px)`,
        }}
      >
        {pitchClasses.length === 0 ? (
          <div
            className={`text-center font-['Jost'] text-[14px] ${
              isDarkMode ? "text-[#999]" : "text-[#666]"
            }`}
          >
            No notes
          </div>
        ) : (
          <>
            {/* Clock diagram */}
            <div className="flex justify-center mb-3">
              <ClockDiagram
                pitchClasses={pitchClasses}
                isDarkMode={isDarkMode}
              />
            </div>

            {/* Metrics */}
            <div className="space-y-2">
              {/* Pitch-Class Set */}
              <div>
                <div
                  className={`font-['Jost'] text-[10px] mb-1 ${
                    isDarkMode ? "text-[#999]" : "text-[#666]"
                  }`}
                >
                  PITCH-CLASS SET
                </div>
                <div
                  className={`font-['Jost'] text-[16px] px-2 py-1 rounded border-2 ${
                    isDarkMode
                      ? "bg-white/10 text-white border-white"
                      : "bg-black/10 text-black border-black"
                  }`}
                >
                  {pitchClasses.join(" ")}
                </div>
              </div>

              {/* Set Class (Prime) */}
              <div>
                <div
                  className={`font-['Jost'] text-[10px] mb-1 ${
                    isDarkMode ? "text-[#999]" : "text-[#666]"
                  }`}
                >
                  SET CLASS (PRIME)
                </div>
                <div
                  className={`font-['Jost'] text-[16px] px-2 py-1 rounded border-2 ${
                    isDarkMode
                      ? "bg-white/10 text-white border-white"
                      : "bg-black/10 text-black border-black"
                  }`}
                >
                  {primeForm.join(" ")}
                </div>
              </div>

              {/* Interval Vector */}
              <div>
                <div
                  className={`font-['Jost'] text-[10px] mb-1 ${
                    isDarkMode ? "text-[#999]" : "text-[#666]"
                  }`}
                >
                  INTERVAL VECTOR
                </div>
                <div
                  className={`font-['Jost'] text-[16px] px-2 py-1 rounded border-2 ${
                    isDarkMode
                      ? "bg-white/10 text-white border-white"
                      : "bg-black/10 text-black border-black"
                  }`}
                >
                  {intervalVector.join(" ")}
                </div>
              </div>

              {/* Interval Class Histogram */}
              <div>
                <IntervalHistogram
                  intervalVector={intervalVector}
                  isDarkMode={isDarkMode}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}

export function PitchClassAnalysis({
  notes,
  isDarkMode,
  glassBlur,
  controlsBlur,
  onClearColumn,
  onShiftColumn,
}: PitchClassAnalysisProps) {
  return (
    <>
      {[0, 1, 2].map((column) => (
        <ColumnAnalysis
          key={column}
          notes={notes}
          column={column}
          isDarkMode={isDarkMode}
          glassBlur={glassBlur}
          controlsBlur={controlsBlur}
          onClearColumn={onClearColumn}
          onShiftColumn={onShiftColumn}
        />
      ))}
    </>
  );
}
