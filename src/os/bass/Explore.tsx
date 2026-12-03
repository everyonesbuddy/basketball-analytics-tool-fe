import { useState } from "react";
import { Card } from "../Bits";
import Fretboard, { type Dot } from "./Fretboard";
import { audio, pluck } from "./audio";
import { MAJOR, midiOf, noteName, solfege, STRINGS, type StringName } from "./theory";

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/**
 * The neck to explore: tap to hear and name any note, light up every place one note lives, or
 * light up do-re-mi from a root (the major scale, each note named by where it sits from your do).
 */
export default function Explore() {
  const [last, setLast] = useState<{ s: StringName; f: number } | null>(null);
  const [find, setFind] = useState("");
  const [doNote, setDoNote] = useState(""); // root for do-re-mi
  const dots: Dot[] = [];
  if (find) for (const s of STRINGS) for (let f = 0; f <= 12; f++) if (noteName(midiOf(s, f)) === find) dots.push({ string: s, fret: f, role: "shape", label: find });
  // Do-re-mi from a root: "do" is the lowest place that note lives on the neck, so you count up from there.
  const doRoot = doNote ? 28 + ((NOTES.indexOf(doNote) - 4 + 12) % 12) : null;
  if (doRoot !== null)
    for (const s of STRINGS)
      for (let f = 0; f <= 12; f++) {
        const m = midiOf(s, f);
        const step = (((m - doRoot) % 12) + 12) % 12;
        if (MAJOR.includes(step)) dots.push({ string: s, fret: f, role: step === 0 ? "next" : "shape", label: solfege(m, doRoot) });
      }
  if (last) dots.push({ string: last.s, fret: last.f, role: "now" });
  return (
    <Card title="Explore the neck" sub="Tap anywhere to hear the note and see its name. Pick a note to see everywhere it lives, or pick a do to see do-re-mi laid out on the neck.">
      <Fretboard
        dots={dots}
        frets={12}
        onTap={(s, f) => {
          setLast({ s, f });
          pluck(midiOf(s, f), audio().currentTime + 0.02, 1.2);
        }}
      />
      <p className="os-flat">
        {last ? (
          <>
            <strong>{noteName(midiOf(last.s, last.f), true)}</strong>
            {doRoot !== null && <span className="os-bass-sol"> · {solfege(midiOf(last.s, last.f), doRoot)}</span>} · {last.s} string, {last.f === 0 ? "open" : `fret ${last.f}`}
          </>
        ) : (
          "Tap a fret."
        )}
      </p>
      <div className="os-row">
        <span className="os-small os-muted">Show every</span>
        {NOTES.map((n) => (
          <button key={n} className={`os-chip ${find === n ? "os-chip--on" : ""}`} onClick={() => (setFind(find === n ? "" : n), setDoNote(""))}>
            {n}
          </button>
        ))}
      </div>
      <div className="os-row">
        <span className="os-small os-muted">Do-re-mi from</span>
        {NOTES.map((n) => (
          <button key={n} className={`os-chip ${doNote === n ? "os-chip--on" : ""}`} onClick={() => (setDoNote(doNote === n ? "" : n), setFind(""))}>
            {n}
          </button>
        ))}
      </div>
      {doRoot !== null && (
        <p className="os-small os-muted os-flat">
          {doNote} is <strong>do</strong> (darker blue). Up the scale: do re mi fa sol la ti, then do&apos; an octave up. A &apos; means an octave higher.
        </p>
      )}
    </Card>
  );
}
