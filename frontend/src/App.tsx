import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import LandingQueryResultsSimple from './imports/LandingQueryResultsSimple';
import Collection from './imports/Collection';

export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: string;
  image: string;
  isFavorited: boolean;
}

export interface ChordNote {
  id: string;
  // Semitone offset from C4 used by the audio engine
  pitch: number;
  // Grid row at time of save (0 = top)
  row: number;
  startTime: number;
  duration: number;
}

export interface Progression {
  id: string;
  backendId?: number;
  title: string;
  notes: ChordNote[];
}

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [collection, setCollection] = useState<Track[]>([]);
  const [progressions, setProgressions] = useState<Progression[]>([]);
  const [pianoNotes, setPianoNotes] = useState<
    Array<{
      id: string;
      pitch: number;
      row?: number;
      startTime: number;
      duration: number;
    }>
  >([]);
  
  // Search page state
  const [queryText, setQueryText] = useState('');
  const [numResults, setNumResults] = useState(3);
  const [numResultsInputValue, setNumResultsInputValue] = useState('3');
  const [obscurityEnabled, setObscurityEnabled] = useState(0);
  const [obscurityInputValue, setObscurityInputValue] = useState('0');
  const [searchResults, setSearchResults] = useState<Array<{
    id: string;
    title: string;
    artist: string;
    duration: string;
    image: string;
  }>>([]);

  // Keep CSS variable-based theming (including slider colors) in sync
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [isDarkMode]);

  // On first load, try to hydrate progressions from the backend.
  useEffect(() => {
    (async () => {
      try {
        const { fetchProgressionsFromBackend } = await import(
          "./api/progressions"
        );
        const loaded = await fetchProgressionsFromBackend();
        if (loaded.length) {
          setProgressions(loaded);
        }
      } catch (err) {
        // If the backend isn't running or the request fails,
        // fall back to in-memory progressions only.
        console.warn("Failed to load progressions from backend", err);
      }
    })();
  }, []);

  const addTrack = (track: Omit<Track, "isFavorited">) => {
    setCollection((prev) => {
      // Check if track already exists
      if (prev.some((t) => t.id === track.id)) {
        return prev;
      }
      return [...prev, { ...track, isFavorited: false }];
    });
  };

  const removeTrack = (trackId: string) => {
    setCollection((prev) => prev.filter((t) => t.id !== trackId));
  };

  const toggleFavorite = (trackId: string) => {
    setCollection((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, isFavorited: !t.isFavorited } : t))
    );
  };

  const isTrackInCollection = (trackId: string) => {
    return collection.some((t) => t.id === trackId);
  };

  const handleClearSearch = () => {
    setQueryText('');
    setNumResults(3);
    setNumResultsInputValue('3');
    setObscurityEnabled(0);
    setObscurityInputValue('0');
    setSearchResults([]);
  };

  const handleSaveProgression = (notes: ChordNote[]) => {
    if (!notes.length) return;
    setProgressions((prev) => {
      const nextIndex = prev.length + 1;
      const tentativeTitle = `Progression ${nextIndex}`;

      // Optimistically add to the UI with a temporary id while
      // we save to the backend. Once the backend responds we
      // replace it with the real database-backed entry.
      const tempId = `prog-temp-${Date.now()}`;
      const optimistic: Progression = {
        id: tempId,
        title: tentativeTitle,
        notes,
      };

      (async () => {
        try {
          const { saveProgressionToBackend } = await import(
            "./api/progressions"
          );
          const saved = await saveProgressionToBackend(
            tentativeTitle,
            notes,
          );
          setProgressions((current) => {
            const withoutTemp = current.filter(
              (p) => p.id !== tempId,
            );
            return [...withoutTemp, saved];
          });
        } catch (err) {
          console.error("Failed to save progression to backend", err);
          // Leave the optimistic entry in place so the user
          // still sees their progression in the Library.
        }
      })();

      return [...prev, optimistic];
    });
  };

  const handleUpdateProgressionTitle = (id: string, title: string) => {
    setProgressions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, title } : p)),
    );

    const target = progressions.find((p) => p.id === id);
    if (target?.backendId != null) {
      (async () => {
        try {
          const { updateProgressionTitleOnBackend } = await import(
            "./api/progressions"
          );
          await updateProgressionTitleOnBackend(
            target.backendId!,
            title,
          );
        } catch (err) {
          console.error(
            "Failed to update progression title on backend",
            err,
          );
        }
      })();
    }
  };

  const handleDeleteProgression = (prog: Progression) => {
    setProgressions((prev) => prev.filter((p) => p.id !== prog.id));

    if (prog.backendId != null) {
      (async () => {
        try {
          const { deleteProgressionFromBackend } = await import(
            "./api/progressions"
          );
          await deleteProgressionFromBackend(prog.backendId!);
        } catch (err) {
          console.error("Failed to delete progression from backend", err);
        }
      })();
    }
  };

  const handleLoadProgression = (prog: Progression) => {
    // Map the saved chord notes back into the piano roll's
    // note format. We use the saved row for visual placement
    // and derive a pitch class for analysis / shifting.
    const mapped = prog.notes.map((note) => {
      const pitchClass =
        ((Math.round(note.pitch) % 12) + 12) % 12;
      return {
        id: note.id,
        pitch: pitchClass,
        row: note.row,
        startTime: note.startTime,
        duration: note.duration,
      };
    });
    setPianoNotes(mapped);
  };

  return (
    <BrowserRouter>
      <div className={`w-full min-h-screen transition-colors ${isDarkMode ? 'bg-[#0a0a0a]' : 'bg-white'}`}>
        <Routes>
          <Route 
            path="/" 
            element={
              <LandingQueryResultsSimple 
                isDarkMode={isDarkMode}
                onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
                onAddTrack={addTrack}
                isTrackInCollection={isTrackInCollection}
                queryText={queryText}
                setQueryText={setQueryText}
                numResults={numResults}
                setNumResults={setNumResults}
                numResultsInputValue={numResultsInputValue}
                setNumResultsInputValue={setNumResultsInputValue}
                obscurityEnabled={obscurityEnabled}
                setObscurityEnabled={setObscurityEnabled}
                obscurityInputValue={obscurityInputValue}
                setObscurityInputValue={setObscurityInputValue}
                searchResults={searchResults}
                setSearchResults={setSearchResults}
                onClearSearch={handleClearSearch}
                pianoNotes={pianoNotes}
                setPianoNotes={setPianoNotes}
                onSaveProgression={handleSaveProgression}
              />
            } 
          />
          <Route 
            path="/collection" 
            element={
              <Collection 
                isDarkMode={isDarkMode}
                onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
                progressions={progressions}
                onUpdateTitle={handleUpdateProgressionTitle}
                onDeleteProgression={handleDeleteProgression}
                onLoadProgression={handleLoadProgression}
              />
            } 
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
