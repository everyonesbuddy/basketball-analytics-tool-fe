/**
 * 4-string bass basics: strings, notes, frequencies, and the note format
 * lessons are written in. No React here, so it's easy to test.
 *
 * Standard 4-string tuning, low to high: E1 A1 D2 G2.
 */

export const STRINGS = ["E", "A", "D", "G"] as const;
export type StringName = (typeof STRINGS)[number];

/** MIDI number of each open string. */
export const OPEN: Record<StringName, number> = { E: 28, A: 33, D: 38, G: 43 };

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export const midiOf = (s: StringName, fret: number) => OPEN[s] + fret;
export const freqOf = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
export const noteName = (midi: number, withOctave = false) => `${NAMES[((midi % 12) + 12) % 12]}${withOctave ? Math.floor(midi / 12) - 1 : ""}`;

/** Nearest MIDI note to a frequency, and how far off it is in cents. */
export function nearest(freq: number): { midi: number; cents: number } {
  const exact = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(exact);
  return { midi, cents: Math.round((exact - midi) * 100) };
}

/** One thing to play (or a rest), with its length in beats. */
export interface Step {
  string: StringName | null; // null = rest
  fret: number;
  beats: number;
  midi: number | null;
}

/**
 * Lessons are written as space-separated tokens:
 *   "E5"     E string, 5th fret, one beat
 *   "A3-0.5" A string, 3rd fret, half a beat (an eighth note)
 *   "r-1"    a one-beat rest
 *   "|"      a bar line (ignored; it just makes lessons easier to read)
 */
export function parse(text: string): Step[] {
  const out: Step[] = [];
  for (const tok of text.trim().split(/\s+/)) {
    if (!tok || tok === "|") continue;
    const m = /^([EADGr])(\d{0,2})(?:-(\d+(?:\.\d+)?))?$/.exec(tok);
    if (!m) throw new Error(`Can't read "${tok}"`);
    const beats = m[3] ? Number(m[3]) : 1;
    if (m[1] === "r") {
      out.push({ string: null, fret: 0, beats, midi: null });
    } else {
      const s = m[1] as StringName;
      const fret = Number(m[2] || 0);
      if (fret > 24) throw new Error(`Fret ${fret} is too high`);
      out.push({ string: s, fret, beats, midi: midiOf(s, fret) });
    }
  }
  return out;
}

/** When each step starts, in beats from the start, and the total length. */
export function timeline(steps: Step[]): { starts: number[]; total: number } {
  const starts: number[] = [];
  let t = 0;
  for (const s of steps) {
    starts.push(t);
    t += s.beats;
  }
  return { starts, total: t };
}

/** How to count a beat position out loud: "1", "&", "e", "a". */
export function countLabel(beatPos: number, beatsPerBar: number): string {
  const inBar = ((beatPos % beatsPerBar) + beatsPerBar) % beatsPerBar;
  const whole = Math.floor(inBar + 1e-6);
  const frac = Math.round((inBar - whole) * 4) / 4;
  if (frac === 0) return String(whole + 1);
  if (frac === 0.5) return "&";
  return frac === 0.25 ? "e" : "a";
}

/**
 * Is what you played the note asked for? Same note counts; the same note
 * an octave off counts too (pitch detection can jump an octave on a bass,
 * and the fret you pressed is what matters here).
 */
export function sameNote(played: number, target: number): "yes" | "octave" | "no" {
  if (played === target) return "yes";
  if (Math.abs(played - target) % 12 === 0 && Math.abs(played - target) <= 12) return "octave";
  return "no";
}

// Movable do: every note named by its distance from the root you pick (your "do").
// The scale is do re mi fa sol la ti; the notes in between get their sharp syllables.
export const SOLFEGE = ["do", "di", "re", "ri", "mi", "fa", "fi", "sol", "si", "la", "li", "ti"];
// Major scale steps from do, in semitones: do re mi fa sol la ti.
export const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** The do-re-mi name of a note from your root: "re", or "do'" an octave up and "do," an octave down. */
export function solfege(midi: number, root: number): string {
  const diff = midi - root;
  const name = SOLFEGE[((diff % 12) + 12) % 12];
  const octave = Math.floor(diff / 12);
  return octave > 0 ? `${name}${"'".repeat(octave)}` : octave < 0 ? `${name}${",".repeat(-octave)}` : name;
}

/** The root to count from: the given note name at or just below the lowest note (so most notes count up from it). */
export function rootFor(pitchClass: number, lowest: number): number {
  let r = lowest - (((lowest - pitchClass) % 12) + 12) % 12;
  if (r < 28) r += 12; // not below the open E
  return r;
}
