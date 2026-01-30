import React from "react";
import { DarkModeToggle } from "../components/DarkModeToggle";
import { PianoRoll } from "../components/PianoRoll";
import { PitchClassAnalysis } from "../components/PitchClassAnalysis";
import { useNavigate } from "react-router-dom";
import type { Track, ChordNote } from "../App";
import backgroundImage from "figma:asset/8366b1472abbc83e8c7ef8987ad903235543ccde.png";
import { Check } from "lucide-react";

// Blur configuration - adjust these values to change the glass effect
const GLASS_BLUR = {
  library: 1, // blur amount for Library button in pixels
  title: 1, // blur amount for ChordShift title container in pixels
  analysis: 4, // blur amount for pitch class analysis containers in pixels
  controls: 0.75, // blur amount for control buttons in pixels
  controlPanel: 4, // blur amount for the left control panel in pixels
};

// Backend toggle is controlled by Vite env:
// set VITE_USE_BACKEND=true in frontend/.env to enable API calls.
const USE_BACKEND =
  String(import.meta.env.VITE_USE_BACKEND).toLowerCase() === "true";

interface QueryDTO {
  query: string;
  numResults: number;
  obscurity: number;
}

interface TrackDTO {
  trackImg: string;
  title: string;
  artist: string;
  duration: number;
}

function LoadingDots({ isDarkMode }: { isDarkMode: boolean }) {
  return (
    <div className="absolute left-[540px] top-[628px] translate-x-[-50%] flex gap-2">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={`w-3 h-3 rounded-full animate-pulse ${
            isDarkMode ? "bg-white" : "bg-black"
          }`}
          style={{
            animationDelay: `${i * 0.15}s`,
            animationDuration: "1s",
          }}
        />
      ))}
    </div>
  );
}

function CollectionButton({
  onClick,
  isDarkMode,
}: {
  onClick: () => void;
  isDarkMode: boolean;
}) {
  return (
    <div
      className={`absolute h-[70px] left-[30px] rounded-[20px] top-[25px] w-[90px] cursor-pointer transition-all hover:opacity-80 border-2 ${
        isDarkMode ? "border-white" : "border-black"
      }`}
      style={{
        backgroundColor: isDarkMode
          ? "rgba(26, 26, 26, 0.3)"
          : "rgba(255, 255, 255, 0.3)",
        backdropFilter: `blur(${GLASS_BLUR.library}px)`,
        WebkitBackdropFilter: `blur(${GLASS_BLUR.library}px)`,
      }}
      onClick={onClick}
    >
      <div
        className="absolute flex h-[calc(1px*((var(--transform-inner-width)*1)+(var(--transform-inner-height)*0)))] items-center justify-center left-[10px] top-[4.12px] w-[calc(1px*((var(--transform-inner-height)*1)+(var(--transform-inner-width)*0)))]"
        style={
          {
            "--transform-inner-width": "41.234375",
            "--transform-inner-height": "3.5625",
          } as React.CSSProperties
        }
      >
        <div className="flex-none rotate-[90deg]">
          <div
            className={`h-[3.571px] relative rounded-[20px] w-[41.237px] ${isDarkMode ? "bg-white" : "bg-black"}`}
          />
        </div>
      </div>
      <div
        className="absolute flex h-[calc(1px*((var(--transform-inner-width)*1)+(var(--transform-inner-height)*0)))] items-center justify-center left-[17.86px] top-[4.12px] w-[calc(1px*((var(--transform-inner-height)*1)+(var(--transform-inner-width)*0)))]"
        style={
          {
            "--transform-inner-width": "41.234375",
            "--transform-inner-height": "3.5625",
          } as React.CSSProperties
        }
      >
        <div className="flex-none rotate-[90deg]">
          <div
            className={`h-[3.571px] relative rounded-[20px] w-[41.237px] ${isDarkMode ? "bg-white" : "bg-black"}`}
          />
        </div>
      </div>
      <div
        className="absolute flex h-[calc(1px*((var(--transform-inner-width)*1)+(var(--transform-inner-height)*0)))] items-center justify-center left-[25.71px] top-[4.12px] w-[calc(1px*((var(--transform-inner-height)*1)+(var(--transform-inner-width)*0)))]"
        style={
          {
            "--transform-inner-width": "41.234375",
            "--transform-inner-height": "3.5625",
          } as React.CSSProperties
        }
      >
        <div className="flex-none rotate-[90deg]">
          <div
            className={`h-[3.571px] relative rounded-[20px] w-[41.237px] ${isDarkMode ? "bg-white" : "bg-black"}`}
          />
        </div>
      </div>
      <div
        className="absolute flex h-[calc(1px*((var(--transform-inner-width)*1)+(var(--transform-inner-height)*0)))] items-center justify-center left-[33.57px] top-[4.12px] w-[calc(1px*((var(--transform-inner-height)*1)+(var(--transform-inner-width)*0)))]"
        style={
          {
            "--transform-inner-width": "41.234375",
            "--transform-inner-height": "3.5625",
          } as React.CSSProperties
        }
      >
        <div className="flex-none rotate-[90deg]">
          <div
            className={`h-[3.571px] relative rounded-[20px] w-[41.237px] ${isDarkMode ? "bg-white" : "bg-black"}`}
          />
        </div>
      </div>
      <div
        className="absolute flex h-[calc(1px*((var(--transform-inner-width)*1)+(var(--transform-inner-height)*0)))] items-center justify-center left-[40.71px] top-[4.12px] w-[calc(1px*((var(--transform-inner-height)*1)+(var(--transform-inner-width)*0)))]"
        style={
          {
            "--transform-inner-width": "41.234375",
            "--transform-inner-height": "3.5625",
          } as React.CSSProperties
        }
      >
        <div className="flex-none rotate-[90deg]">
          <div
            className={`h-[3.571px] relative rounded-[20px] w-[41.237px] ${isDarkMode ? "bg-white" : "bg-black"}`}
          />
        </div>
      </div>
      <div
        className="absolute flex h-[calc(1px*((var(--transform-inner-width)*1)+(var(--transform-inner-height)*0)))] items-center justify-center left-[47.86px] top-[4.12px] w-[calc(1px*((var(--transform-inner-height)*1)+(var(--transform-inner-width)*0)))]"
        style={
          {
            "--transform-inner-width": "41.234375",
            "--transform-inner-height": "3.5625",
          } as React.CSSProperties
        }
      >
        <div className="flex-none rotate-[90deg]">
          <div
            className={`h-[3.571px] relative rounded-[20px] w-[41.237px] ${isDarkMode ? "bg-white" : "bg-black"}`}
          />
        </div>
      </div>
      <div
        className="absolute flex h-[calc(1px*((var(--transform-inner-width)*0.9585346579551697)+(var(--transform-inner-height)*0.1530061960220337)))] items-center justify-center left-[54.29px] top-[4.12px] w-[calc(1px*((var(--transform-inner-height)*0.9882252216339111)+(var(--transform-inner-width)*0.2849760055541992)))]"
        style={
          {
            "--transform-inner-width": "42.859375",
            "--transform-inner-height": "3.53125",
          } as React.CSSProperties
        }
      >
        <div className="flex-none rotate-[73.443deg] skew-x-[352.314deg]">
          <div
            className={`h-[3.534px] relative rounded-[20px] w-[42.868px] ${isDarkMode ? "bg-white" : "bg-black"}`}
          />
        </div>
      </div>
      <p
        className={`absolute left-0 bottom-[4px] w-full text-center font-['Jost'] text-[12px] transition-colors ${
          isDarkMode ? "text-white" : "text-black"
        }`}
      >
        Library
      </p>
    </div>
  );
}

export default function LandingQueryResults({
  isDarkMode,
  onToggleDarkMode,
  onAddTrack,
  isTrackInCollection,
  queryText,
  setQueryText,
  numResults,
  setNumResults,
  numResultsInputValue,
  setNumResultsInputValue,
  obscurityEnabled,
  setObscurityEnabled,
  obscurityInputValue,
  setObscurityInputValue,
  searchResults,
  setSearchResults,
  onClearSearch,
  pianoNotes,
  setPianoNotes,
  onSaveProgression,
}: {
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onAddTrack: (track: Omit<Track, "isFavorited">) => void;
  isTrackInCollection: (trackId: string) => boolean;
  queryText: string;
  setQueryText: (text: string) => void;
  numResults: number;
  setNumResults: (num: number) => void;
  numResultsInputValue: string;
  setNumResultsInputValue: (val: string) => void;
  obscurityEnabled: number;
  setObscurityEnabled: (value: number) => void;
  obscurityInputValue: string;
  setObscurityInputValue: (val: string) => void;
  searchResults: Array<{
    id: string;
    title: string;
    artist: string;
    duration: string;
    image: string;
  }>;
  setSearchResults: (
    results: Array<{
      id: string;
      title: string;
      artist: string;
      duration: string;
      image: string;
    }>,
  ) => void;
  onClearSearch: () => void;
  pianoNotes: Array<{
    id: string;
    pitch: number;
    row?: number;
    startTime: number;
    duration: number;
  }>;
  setPianoNotes: React.Dispatch<
    React.SetStateAction<
      Array<{
        id: string;
        pitch: number;
        row?: number;
        startTime: number;
        duration: number;
      }>
    >
  >;
  onSaveProgression: (notes: ChordNote[]) => void;
}) {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = React.useState(false);
  const [shouldAnimate, setShouldAnimate] =
    React.useState(false);
  const shiftHandlerRef = React.useRef<((column: number) => void) | null>(
    null,
  );

  const handleNumResultsInputChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setNumResultsInputValue(e.target.value);
  };

  const finalizeNumResultsValue = () => {
    if (numResultsInputValue === "") {
      setNumResultsInputValue(numResults.toString());
      return;
    }
    const val = parseInt(numResultsInputValue);
    const clampedValue = Math.max(
      1,
      Math.min(10, isNaN(val) ? numResults : val),
    );
    setNumResults(clampedValue);
    setNumResultsInputValue(clampedValue.toString());
  };

  const handleNumResultsKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Enter") {
      finalizeNumResultsValue();
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleObscurityInputChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setObscurityInputValue(e.target.value);
  };

  const finalizeObscurityValue = () => {
    if (obscurityInputValue === "") {
      setObscurityInputValue(obscurityEnabled.toString());
      return;
    }
    const val = parseInt(obscurityInputValue);
    const clampedValue = Math.max(
      0,
      Math.min(100, isNaN(val) ? obscurityEnabled : val),
    );
    setObscurityEnabled(clampedValue);
    setObscurityInputValue(clampedValue.toString());
  };

  const handleObscurityKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Enter") {
      finalizeObscurityValue();
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleObscuritySliderChange = (value: number) => {
    setObscurityEnabled(value);
    setObscurityInputValue(value.toString());
  };

  const handleClear = () => {
    onClearSearch();
  };

  // Dummy data pool for generating random tracks
  const TRACK_TITLES = [
    "Midnight Dreams",
    "Electric Avenue",
    "Neon Lights",
    "Ocean Waves",
    "Desert Storm",
    "Crystal Clear",
    "Velvet Sky",
    "Golden Hour",
    "Purple Rain",
    "Silver Lining",
    "Cosmic Dance",
    "Starlight Serenade",
    "Moonlit Path",
    "Summer Breeze",
    "Winter Wonderland",
    "Autumn Leaves",
    "Spring Awakening",
    "Thunder Road",
    "Silent Night",
    "Morning Glory",
    "Evening Star",
    "Sunset Boulevard",
    "Rainbow Connection",
    "Blue Horizon",
  ];

  const ARTIST_NAMES = [
    "The Midnight Riders",
    "Electric Echo",
    "Neon Dreams",
    "Ocean Blue",
    "Desert Rose",
    "Crystal Waters",
    "Velvet Underground",
    "Golden Gate",
    "Purple Haze",
    "Silver Bullets",
    "Cosmic Rays",
    "Starlight Express",
    "Luna Park",
    "Summer Rain",
    "Winter Storm",
    "Autumn Fire",
    "Spring Tide",
    "Thunder Cats",
    "Silent Knights",
    "Morning Dew",
    "Evening Shade",
    "Sunset Drive",
    "Rainbow Serpent",
    "Blue Horizon Band",
  ];

  const ALBUM_IMAGES = [
    "https://images.unsplash.com/photo-1616663395403-2e0052b8e595?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxhbGJ1bSUyMGNvdmVyJTIwbXVzaWN8ZW58MXx8fHwxNzYyOTMzNDUxfDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    "https://images.unsplash.com/photo-1697238724753-60c0c31132d3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx2aW55bCUyMHJlY29yZCUyMGFsYnVtfGVufDF8fHx8MTc2Mjk3NTcxOXww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    "https://images.unsplash.com/photo-1484755560615-a4c64e778a6c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxtdXNpYyUyMGFydHdvcmt8ZW58MXx8fHwxNzYzMDAwNjgwfDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    "https://images.unsplash.com/photo-1711054824441-064a99073a0b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxjZCUyMGNvdmVyJTIwYXJ0fGVufDF8fHx8MTc2MzAwMDY4MHww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    "https://images.unsplash.com/photo-1619983081593-e2ba5b543168?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxyZXRybyUyMG11c2ljJTIwYWxidW18ZW58MXx8fHwxNzYzMDAwNjgwfDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
  ];

  const handleSearch = async () => {
    setIsLoading(true);
    setShouldAnimate(true);

    if (!USE_BACKEND) {
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const mockTracks: TrackDTO[] = Array.from(
        { length: numResults },
        (_, index) => {
          const titleIndex = Math.floor(
            Math.random() * TRACK_TITLES.length,
          );
          const artistIndex = Math.floor(
            Math.random() * ARTIST_NAMES.length,
          );
          const imageIndex = Math.floor(
            Math.random() * ALBUM_IMAGES.length,
          );
          const minutes = Math.floor(Math.random() * 4) + 1;
          const seconds = Math.floor(Math.random() * 60);
          const durationInSeconds = minutes * 60 + seconds;

          return {
            trackImg: ALBUM_IMAGES[imageIndex],
            title: TRACK_TITLES[titleIndex],
            artist: ARTIST_NAMES[artistIndex],
            duration: durationInSeconds,
          };
        },
      );

      const results = mockTracks.map((track, index) => ({
        id: `track-${Date.now()}-${index}`,
        title: track.title,
        artist: track.artist,
        duration: `${Math.floor(track.duration / 60)}:${(track.duration % 60).toString().padStart(2, "0")}`,
        image: track.trackImg,
      }));

      setSearchResults(results);
      setIsLoading(false);
      return;
    }

    const dto: QueryDTO = {
      query: queryText,
      numResults: numResults,
      obscurity: obscurityEnabled,
    };

    try {
      const response = await axios.post<{ tracks: TrackDTO[] }>(
        "/api/search",
        dto,
      );

      const results = response.data.tracks.map(
        (track, index) => ({
          id: `track-${Date.now()}-${index}`,
          title: track.title,
          artist: track.artist,
          duration: `${Math.floor(track.duration / 60)}:${(track.duration % 60).toString().padStart(2, "0")}`,
          image: track.trackImg,
        }),
      );

      setSearchResults(results);
    } catch (error) {
      console.error("Error fetching tracks:", error);
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate the minimum height needed
  const minHeight =
    pianoNotes.length > 0
      ? 598 + 700 + 100 // piano roll top + analysis box height + extra padding
      : searchResults.length > 0
        ? 628 + (searchResults.length - 1) * 120 + 100 + 150
        : 1100; // Changed from "100vh" to fixed height to accommodate analysis boxes

  return (
    <div
      className="relative w-full min-h-screen"
      style={{ minHeight }}
      data-name="Landing/Query/Results"
    >
      {/* Background image with conditional invert */}
      <div
        className="fixed inset-0 w-full h-full transition-all pointer-events-none"
        style={{
          backgroundImage: `url(${backgroundImage})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          filter: isDarkMode ? "none" : "invert(1)",
          zIndex: 0,
        }}
      />

      <DarkModeToggle
        isDarkMode={isDarkMode}
        onToggle={onToggleDarkMode}
      />
      <CollectionButton
        onClick={() => navigate("/collection")}
        isDarkMode={isDarkMode}
      />

      <div
        className="relative mx-auto w-full max-w-[1080px]"
        style={{ zIndex: 1 }}
      >
        {/* Glass container for ChordShift Title and Subtitle */}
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
          {/* ChordShift Title */}
          <p
            className={`font-['Jost'] font-normal leading-[normal] text-[40px] text-center transition-colors ${
              isDarkMode ? "text-white" : "text-[#0a0a0a]"
            }`}
          >
            ChordShift
          </p>

          {/* Subtitle */}
          <p
            className={`font-['Jost'] font-normal leading-[normal] text-[20px] text-center mt-2 transition-colors ${
              isDarkMode ? "text-[#d1d5db]" : "text-[#6b7280]"
            }`}
          >
            An experiment in harmonic tension and release
          </p>
        </div>

        {/* Piano Roll */}
        <PianoRoll
          isDarkMode={isDarkMode}
          onNotesChange={setPianoNotes}
          notes={pianoNotes}
          controlPanelBlur={GLASS_BLUR.controlPanel}
          onSaveProgression={onSaveProgression}
          onRegisterShiftHandler={(handler) => {
            shiftHandlerRef.current = handler;
          }}
        />

        {/* Pitch Class Analysis */}
        <PitchClassAnalysis
          notes={pianoNotes}
          isDarkMode={isDarkMode}
          glassBlur={GLASS_BLUR.analysis}
          controlsBlur={GLASS_BLUR.controls}
          onShiftColumn={(column) => {
            if (shiftHandlerRef.current) {
              shiftHandlerRef.current(column);
            }
          }}
          onClearColumn={(column) => {
            // Remove all notes that exist in this column
            setPianoNotes((prevNotes) =>
              prevNotes.filter(
                (note) =>
                  !(
                    column >= note.startTime &&
                    column < note.startTime + note.duration
                  ),
              ),
            );
          }}
        />

        {/* Loading state */}
        {isLoading && <LoadingDots isDarkMode={isDarkMode} />}

        {/* Dynamic track results */}
        {!isLoading &&
          searchResults.map((track, index) => {
            const topPosition = 628 + index * 120;
            const animationDelay = index * 0.1;
            return (
              <React.Fragment key={track.id}>
                {/* Track card background */}
                <div
                  className={`absolute h-[100px] left-[90px] rounded-[20px] w-[900px] border-2 transition-all ${shouldAnimate ? "animate-fade-in-up" : ""} ${
                    isDarkMode
                      ? "bg-[#1a1a1a] border-white"
                      : "bg-white border-black"
                  }`}
                  style={{
                    top: `${topPosition}px`,
                    ...(shouldAnimate && {
                      animationDelay: `${animationDelay}s`,
                      opacity: 0,
                      animationFillMode: "forwards",
                    }),
                    ...(!shouldAnimate && { opacity: 1 }),
                  }}
                />

                {/* Album artwork */}
                <div
                  className={`absolute left-[90px] rounded-[20px] size-[100px] overflow-hidden ${shouldAnimate ? "animate-fade-in-up" : ""}`}
                  style={{
                    top: `${topPosition}px`,
                    ...(shouldAnimate && {
                      animationDelay: `${animationDelay}s`,
                      opacity: 0,
                      animationFillMode: "forwards",
                    }),
                    ...(!shouldAnimate && { opacity: 1 }),
                  }}
                >
                  <img
                    alt={track.title}
                    className="absolute inset-0 max-w-none object-50%-50% object-cover pointer-events-none rounded-[20px] size-full"
                    src={track.image}
                  />
                </div>

                {/* Track title */}
                <p
                  className={`absolute font-['Jost'] h-[33px] leading-[normal] left-[204px] not-italic text-[24px] w-[600px] transition-colors ${shouldAnimate ? "animate-fade-in-up" : ""} ${
                    isDarkMode ? "text-white" : "text-[#0a0a0a]"
                  }`}
                  style={{
                    top: `${topPosition + 13}px`,
                    ...(shouldAnimate && {
                      animationDelay: `${animationDelay}s`,
                      opacity: 0,
                      animationFillMode: "forwards",
                    }),
                    ...(!shouldAnimate && { opacity: 1 }),
                  }}
                >
                  {track.title}
                </p>

                {/* Artist name */}
                <p
                  className={`absolute font-['Jost'] h-[33px] italic leading-[normal] left-[204px] text-[20px] w-[600px] transition-colors ${shouldAnimate ? "animate-fade-in-up" : ""} ${
                    isDarkMode
                      ? "text-[#d1d5db]"
                      : "text-[#6b7280]"
                  }`}
                  style={{
                    top: `${topPosition + 50}px`,
                    ...(shouldAnimate && {
                      animationDelay: `${animationDelay}s`,
                      opacity: 0,
                      animationFillMode: "forwards",
                    }),
                    ...(!shouldAnimate && { opacity: 1 }),
                  }}
                >
                  {track.artist}
                </p>

                {/* Duration */}
                <p
                  className={`absolute font-['Jost'] h-[33px] leading-[normal] left-[831px] not-italic text-[24px] w-[67px] transition-colors ${shouldAnimate ? "animate-fade-in-up" : ""} ${
                    isDarkMode ? "text-white" : "text-[#0a0a0a]"
                  }`}
                  style={{
                    top: `${topPosition + 36}px`,
                    ...(shouldAnimate && {
                      animationDelay: `${animationDelay}s`,
                      opacity: 0,
                      animationFillMode: "forwards",
                    }),
                    ...(!shouldAnimate && { opacity: 1 }),
                  }}
                >
                  {track.duration}
                </p>

                {/* Add button */}
                <div
                  className={`absolute left-[906px] size-[70px] cursor-pointer rounded-full transition-all hover:scale-110 border-2 ${shouldAnimate ? "animate-fade-in-up" : ""} ${
                    isTrackInCollection(track.id)
                      ? "bg-green-500 border-green-600"
                      : isDarkMode
                        ? "bg-white border-white"
                        : "bg-black border-black"
                  }`}
                  style={{
                    top: `${topPosition + 16}px`,
                    ...(shouldAnimate && {
                      animationDelay: `${animationDelay}s`,
                      opacity: 0,
                      animationFillMode: "forwards",
                    }),
                    ...(!shouldAnimate && { opacity: 1 }),
                  }}
                  onClick={() => onAddTrack(track)}
                />

                {/* Check mark or plus icon */}
                {isTrackInCollection(track.id) ? (
                  <div
                    className={`absolute left-[921px] pointer-events-none ${shouldAnimate ? "animate-fade-in-up" : ""}`}
                    style={{
                      top: `${topPosition + 30}px`,
                      ...(shouldAnimate && {
                        animationDelay: `${animationDelay}s`,
                        opacity: 0,
                        animationFillMode: "forwards",
                      }),
                      ...(!shouldAnimate && { opacity: 1 }),
                    }}
                  >
                    <Check
                      size={40}
                      className="text-white"
                      strokeWidth={3}
                    />
                  </div>
                ) : (
                  <p
                    className={`absolute font-['Jost'] h-[28px] leading-[normal] left-[921px] not-italic text-[64px] w-[19px] pointer-events-none ${shouldAnimate ? "animate-fade-in-up" : ""} ${
                      isDarkMode ? "text-black" : "text-white"
                    }`}
                    style={{
                      top: `${topPosition + 16}px`,
                      ...(shouldAnimate && {
                        animationDelay: `${animationDelay}s`,
                        opacity: 0,
                        animationFillMode: "forwards",
                      }),
                      ...(!shouldAnimate && { opacity: 1 }),
                    }}
                  >
                    +
                  </p>
                )}
              </React.Fragment>
            );
          })}
      </div>
    </div>
  );
}
