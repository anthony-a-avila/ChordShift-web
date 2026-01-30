# ChordShift

### An Experiment in Harmonic Tension and Release

ChordShift is a web browser tool designed to help musicians and composers explore unique harmonic combinations using algorithmic generation. By leveraging pitch-class sets within the 12-tone equal temperament system, ChordShift enables users to discover novel harmonic ideas and expand their musical vocabulary.



This repo contains a Vite + React frontend (`frontend/`) and an Express + SQLite backend (`backend/`) that together implement a pitch-class-based “chord shifting” experiment.

## Features

- **Piano-roll chord input**: build a 3-chord progression by placing notes on a 12-note grid (each column is treated as a chord).
- **SHIFT per chord**: replace one chord with a different chord of a similar level of dissonance, with different user-chosen metrics.
- **Pitch-class analysis**: each chord is visualized/analysed as a pitch-class set (e.g., clock diagram + metrics).
- **Playback controls**: play the progression, adjust tempo, sustain, volume, and oscillator waveform.
- **Library**: save progressions to a local SQLite DB and preview/load/rename/download/delete them later.

## Understanding dissonance in the app

ChordShift doesn’t try to label chords (maj7, sus4, etc.). It treats a chord as a set of pitch classes (0–11). When you press `SHIFT`, the backend:

1. Computes all pairwise intervals inside the chord (in semitones).
2. Looks up a dissonance score for each interval using a selected Dissonance Profile.
3. Chooses a different chord (same number of notes) whose dissonance “shape” is similar, while also trying to stay close to the current/neighboring chords to reduce jarring jumps.


### Dissonance Profile (interval weights)

The 12 chromatic notes can be modelled as a pitch class set which is effectively the integers mod 12 in a music theory context.

The shipped profiles are:

- **Default**: emphasizes m2 (`1`) and tritone (`6`) as most dissonant; P4 (`5`) / P5 (`7`) are low.
- **Circle of Fifths**: pushes m2 (`1`), M3 (`4`), m6 (`8`), M7 (`11`) higher, with the tritone (`6`) highest.
- **Custom P-Limit**: gentler weighting overall; mostly distinguishes tritone (`6`) and m2/M7 (`1`/`11`).
- **Low/Med/High**: coarse buckets (mostly `0`, `1`, `2`) to make results less sensitive to tiny interval changes.
- **Each Unique**: assigns a unique rank to every interval (most dissonant = tritone, then m2, then M7, etc.).
- **Ohio**: intentionally “non-traditional” weighting (e.g. low scores for m2 and tritone, higher for P4/P5); it’s there to get weird results.

### Aggregation Method (how the chord is summarized)

After scoring all pairwise intervals in the chord, the aggregation method decides what “similar dissonance” means:

- **Max Interval Only** (`maxIntervalOnly`): match the chord’s single most-dissonant interval score and how often that max occurs.
- **Max Interval + Fullness** (`maxIntervalFullness`): match the chord’s average dissonance across *all* intervals (“fullness”).
- **Interval Vector Matching** (`intervalVectorMatching`): only consider chords with the exact same interval vector (same interval counts), then pick a random match.

## How SHIFT picks a replacement

Regardless of the settings, the SHIFT algorithm also:

- Never returns the original chord, or an exact copy of the immediate left/right neighbor (prevents obvious toggling).
- Adds a small amount of randomness among the best-scoring candidates so repeated SHIFT presses explore variations instead of getting stuck.

## Running locally (quick)

- Backend: `cd backend && npm install && npm run build && npm start` (listens on `http://localhost:4000`)
- Frontend: `cd frontend && npm install && npm run dev`

Notes:

- The frontend’s SHIFT and Library features expect the backend to be running.
