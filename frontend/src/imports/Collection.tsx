import { DarkModeToggle } from "../components/DarkModeToggle";
import { useNavigate } from "react-router-dom";
import type { Progression, ChordNote } from "../App";
import React from "react";
import backgroundImage from "figma:asset/8366b1472abbc83e8c7ef8987ad903235543ccde.png";
import { playNotes, stopAllAudio, getTempoBpm } from "../audioEngine";

// Glass blur configuration to match landing page
const GLASS_BLUR = {
  title: 10,
  progressionCard: 4,
};

function BackToQueryPage({ onClick, isDarkMode }: { onClick: () => void; isDarkMode: boolean }) {
  return (
    <div 
      className={`absolute h-[70px] left-[30px] rounded-[20px] top-[25px] w-[90px] cursor-pointer transition-all hover:opacity-80 border-2 ${
        isDarkMode ? 'bg-[#1a1a1a] border-white' : 'bg-white border-black'
      }`}
      style={{
        backgroundColor: isDarkMode
          ? "rgba(26, 26, 26, 0.3)"
          : "rgba(255, 255, 255, 0.3)",
        backdropFilter: `blur(${GLASS_BLUR.title}px)`,
        WebkitBackdropFilter: `blur(${GLASS_BLUR.title}px)`,
      }}
      onClick={onClick}
    >
      {/* Left-pointing chevron */}
      <svg className="absolute h-[30px] left-[32px] top-[20px] w-[25px]" fill="none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 30">
        <path d="M 15 0 L 0 15 L 15 30" className={isDarkMode ? 'stroke-white' : 'stroke-black'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export default function Collection({
  isDarkMode,
  onToggleDarkMode,
  progressions,
  onUpdateTitle,
  onDeleteProgression,
  onLoadProgression,
}: {
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  progressions: Progression[];
  onUpdateTitle: (id: string, title: string) => void;
  onDeleteProgression: (prog: Progression) => void;
  onLoadProgression: (prog: Progression) => void;
}) {
  const navigate = useNavigate();
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [playingId, setPlayingId] = React.useState<string | null>(null);

  const GRID_ROWS = 12;
  const GRID_COLS = 3;

  // For Library cards, prefer the saved row so the mini piano roll
  // exactly matches the voicing at the time the progression was saved.
  // Fall back to a simple chromatic mapping if row is missing.
  const getRowForNote = (note: ChordNote): number => {
    const rawRow = (note as any).row;
    if (typeof rawRow === "number" && !Number.isNaN(rawRow)) {
      return Math.max(0, Math.min(GRID_ROWS - 1, rawRow));
    }
    const pitchClass =
      ((Math.round(note.pitch) % 12) + 12) % 12;
    return GRID_ROWS - 1 - pitchClass;
  };

  const downloadProgressionAsMidi = (prog: Progression) => {
    if (!prog.notes.length) return;
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const PPQ = 480; // pulses per quarter note
    const bpm = getTempoBpm();
    const clampedBpm = Math.max(20, Math.min(300, bpm || 120));
    const microsPerQuarter = Math.round(60000000 / clampedBpm);

    type MidiEvent = {
      tick: number;
      status: number;
      data1: number;
      data2: number;
    };

    const events: MidiEvent[] = [];

    prog.notes.forEach((note) => {
      const startTick = note.startTime * PPQ;
      const endTick = (note.startTime + note.duration) * PPQ;
      const midiNote = 60 + Math.round(note.pitch); // C4 (60) + semitone offset

      events.push({
        tick: startTick,
        status: 0x90, // note on, channel 0
        data1: midiNote,
        data2: 100,
      });

      events.push({
        tick: endTick,
        status: 0x80, // note off, channel 0
        data1: midiNote,
        data2: 0,
      });
    });

    events.sort((a, b) => {
      if (a.tick !== b.tick) return a.tick - b.tick;
      return a.status - b.status;
    });

    const track: number[] = [];

    const pushVarLen = (value: number) => {
      let buffer = value & 0x7f;
      while ((value >>= 7)) {
        buffer <<= 8;
        buffer |= (value & 0x7f) | 0x80;
      }
      while (true) {
        track.push(buffer & 0xff);
        if (buffer & 0x80) buffer >>= 8;
        else break;
      }
    };

    // Tempo meta event at start
    pushVarLen(0);
    track.push(
      0xff,
      0x51,
      0x03,
      (microsPerQuarter >> 16) & 0xff,
      (microsPerQuarter >> 8) & 0xff,
      microsPerQuarter & 0xff,
    );

    let lastTick = 0;
    for (const ev of events) {
      const delta = ev.tick - lastTick;
      pushVarLen(delta);
      track.push(ev.status, ev.data1 & 0x7f, ev.data2 & 0x7f);
      lastTick = ev.tick;
    }

    // End of track
    pushVarLen(0);
    track.push(0xff, 0x2f, 0x00);

    const trackLength = track.length;

    const header: number[] = [
      // Header chunk
      0x4d, 0x54, 0x68, 0x64, // 'MThd'
      0x00, 0x00, 0x00, 0x06, // header length
      0x00, 0x00, // format 0
      0x00, 0x01, // one track
      (PPQ >> 8) & 0xff,
      PPQ & 0xff,
    ];

    const trackHeader: number[] = [
      0x4d, 0x54, 0x72, 0x6b, // 'MTrk'
      (trackLength >> 24) & 0xff,
      (trackLength >> 16) & 0xff,
      (trackLength >> 8) & 0xff,
      trackLength & 0xff,
    ];

    const bytes = new Uint8Array([...header, ...trackHeader, ...track]);
    const blob = new Blob([bytes], { type: "audio/midi" });

    const sanitize = (name: string) =>
      name.replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "") || "progression";

    const fileName = `${sanitize(prog.title)}.mid`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleTitleSubmit = (id: string, value: string) => {
    const trimmed = value.trim();
    if (trimmed) {
      onUpdateTitle(id, trimmed);
    }
    setEditingId(null);
  };

  const handlePlayProgression = (prog: Progression) => {
    // If this progression is already playing, stop it (toggle behavior)
    if (playingId === prog.id) {
      stopAllAudio();
      setPlayingId(null);
      return;
    }

    playNotes(prog.notes, {
      onStop: () => {
        setPlayingId((current) => (current === prog.id ? null : current));
      },
    });

    setPlayingId(prog.id);
  };

  return (
    <div className="relative size-full overflow-y-auto" data-name="Library">
      {/* Background image with conditional invert */}
      <div 
        className="fixed inset-0 w-full h-full transition-all"
        style={{
          backgroundImage: `url(${backgroundImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          filter: isDarkMode ? 'none' : 'invert(1)',
          zIndex: 0
        }}
      />
      
      <DarkModeToggle isDarkMode={isDarkMode} onToggle={onToggleDarkMode} />
      <BackToQueryPage onClick={() => navigate('/')} isDarkMode={isDarkMode} />

      <div className="relative mx-auto w-full max-w-[1080px]" style={{ zIndex: 1 }}>
        {/* Glass container for Library Title - matching ChordShift on landing page */}
        <div
          className={`absolute left-[540px] top-[22px] translate-x-[-50%] border-2 px-8 py-4 transition-all ${
            isDarkMode ? "border-white" : "border-black"
          }`}
          style={{
            backgroundColor: isDarkMode
              ? "rgba(26, 26, 26, 0.3)"
              : "rgba(255, 255, 255, 0.3)",
            backdropFilter: `blur(${GLASS_BLUR.title}px)`,
            WebkitBackdropFilter: `blur(${GLASS_BLUR.title}px)`,
          }}
        >
          <p
            className={`font-['Jost'] font-normal leading-[normal] text-[40px] text-center transition-colors ${
              isDarkMode ? "text-white" : "text-[#0a0a0a]"
            }`}
          >
            Library
          </p>
        </div>

        {/* Progression list positioned fully below the Library title */}
        <div
          className="absolute left-1/2 flex w-full max-w-[1080px] -translate-x-1/2 flex-col items-center pb-32 space-y-6"
          style={{ top: 150 }}
        >
          {progressions.map((prog, index) => (
            <div
              key={prog.id}
              className={`relative mx-auto w-[900px] border-2 transition-colors ${
                isDarkMode ? "border-white" : "border-black"
              }`}
              style={{
                marginTop: index === 0 ? 0 : 8,
                backgroundColor: isDarkMode
                  ? "rgba(26, 26, 26, 0.3)"
                  : "rgba(255, 255, 255, 0.3)",
                backdropFilter: `blur(${GLASS_BLUR.progressionCard}px)`,
                WebkitBackdropFilter: `blur(${GLASS_BLUR.progressionCard}px)`,
              }}
            >
              {/* Title row */}
              <div className="flex items-center justify-between px-8 pt-4 pb-2">
                <div className="flex-1">
                  {editingId === prog.id ? (
                    <input
                      autoFocus
                      defaultValue={prog.title}
                      className={`w-full bg-transparent border-b text-[16px] font-['Jost'] outline-none ${
                        isDarkMode
                          ? "border-white text-white"
                          : "border-black text-[#0a0a0a]"
                      }`}
                      onBlur={(e) =>
                        handleTitleSubmit(prog.id, e.target.value)
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleTitleSubmit(
                            prog.id,
                            (e.target as HTMLInputElement).value,
                          );
                        } else if (e.key === "Escape") {
                          setEditingId(null);
                        }
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className={`text-left text-[16px] font-['Jost'] underline-offset-2 hover:underline ${
                        isDarkMode
                          ? "text-white"
                          : "text-[#0a0a0a]"
                      }`}
                      onClick={() => setEditingId(prog.id)}
                    >
                      {prog.title}
                    </button>
                  )}
                </div>
              </div>

              {/* Mini piano roll + controls row */}
              <div className="grid grid-cols-[1fr_auto] items-stretch gap-6 px-8 pb-4 pt-1">
                {/* Compact piano roll */}
                <div
                  className={`relative border ${
                    isDarkMode
                      ? "bg-white border-white"
                      : "bg-white border-[#cbd5e1]"
                  }`}
                  style={{ height: 80 }}
                >
                  {/* Grid */}
                  {Array.from({ length: GRID_COLS + 1 }).map(
                    (_, col) => (
                      <div
                        key={`col-${col}`}
                        className="absolute top-0 bottom-0 border-r border-[#e5e5e5]"
                        style={{
                          left: `${(col / GRID_COLS) * 100}%`,
                        }}
                      />
                    ),
                  )}
                  {Array.from({ length: GRID_ROWS }).map(
                    (_, row) => (
                      <div
                        key={`row-${row}`}
                        className="absolute left-0 right-0 border-b border-[#f1f5f9]"
                        style={{
                          top: `${(row / GRID_ROWS) * 100}%`,
                        }}
                      />
                    ),
                  )}

                  {/* Notes */}
                  {prog.notes.map((note) => {
                    const row = getRowForNote(note);
                    const rowHeight = 100 / GRID_ROWS;
                    const colWidth = 100 / GRID_COLS;
                    const top = row * rowHeight + rowHeight * 0.1;
                    const height = rowHeight * 0.8;
                    const left = note.startTime * colWidth;
                    const width = note.duration * colWidth;
                    return (
                      <div
                        key={note.id}
                        className="absolute bg-black"
                        style={{
                          top: `${top}%`,
                          left: `${left}%`,
                          width: `${width}%`,
                          height: `${height}%`,
                        }}
                      />
                    );
                  })}
                </div>

                {/* Right edge: Load + Play + Download + Trash controls */}
                <div className="flex items-center justify-end gap-2">
                  {/* Load into main piano roll */}
                  <button
                    type="button"
                    className={`flex items-center justify-center border font-['Jost'] transition-all hover:opacity-80 ${
                      isDarkMode
                        ? "bg-[#1a1a1a] border-white text-white"
                        : "bg-white border-black text-[#0a0a0a]"
                    }`}
                    onClick={() => {
                      // Load progression into the main piano roll
                      // and navigate back to the landing page.
                      onLoadProgression(prog);
                      navigate("/");
                    }}
                    style={{ width: 36, height: 36 }}
                    title="Load into piano roll"
                  >
                    {/* Simple "upload" style icon */}
                    <svg
                      viewBox="0 0 24 24"
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 21V7" />
                      <polyline points="6 13 12 7 18 13" />
                      <rect x="5" y="3" width="14" height="2" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className={`flex items-center justify-center border font-['Jost'] transition-all hover:opacity-80 ${
                      isDarkMode
                        ? "bg-[#1a1a1a] border-white text-white"
                        : "bg-white border-black text-[#0a0a0a]"
                    }`}
                    onClick={() => handlePlayProgression(prog)}
                    style={{ width: 36, height: 36 }}
                  >
                    {playingId === prog.id ? (
                      <svg
                        viewBox="0 0 24 24"
                        className="w-5 h-5"
                        fill="currentColor"
                      >
                        <rect x="6" y="6" width="12" height="12" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        className="w-5 h-5"
                        fill="currentColor"
                      >
                        <polygon points="8,5 19,12 8,19" />
                      </svg>
                    )}
                  </button>
                  <button
                    type="button"
                    className={`flex items-center justify-center border font-['Jost'] transition-all hover:opacity-80 ${
                      isDarkMode
                        ? "bg-[#1a1a1a] border-white text-white"
                        : "bg-white border-black text-[#0a0a0a]"
                    }`}
                    // Download behavior to be implemented later
                    onClick={() => downloadProgressionAsMidi(prog)}
                    style={{ width: 36, height: 36 }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 3v14" />
                      <polyline points="6 11 12 17 18 11" />
                      <rect x="5" y="19" width="14" height="2" />
                    </svg>
                  </button>

                  {/* Trash / delete button */}
                  <button
                    type="button"
                    className={`flex items-center justify-center border font-['Jost'] transition-all hover:opacity-80 ${
                      isDarkMode
                        ? "bg-[#1a1a1a] border-white text-white"
                        : "bg-white border-black text-[#0a0a0a]"
                    }`}
                    onClick={() => {
                      onDeleteProgression(prog);
                    }}
                    style={{ width: 36, height: 36 }}
                    title="Delete progression"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6" />
                      <path d="M14 11v6" />
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))}
          {/* Spacer to ensure visual padding below the last card */}
          <div style={{ height: 48 }} />
        </div>
      </div>
    </div>
  );
}
