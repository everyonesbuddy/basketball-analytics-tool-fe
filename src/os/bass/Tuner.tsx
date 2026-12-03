import { useEffect, useRef, useState } from "react";
import { FiMic, FiSquare, FiVolume2 } from "react-icons/fi";
import { Card, ErrorNote } from "../Bits";
import { audio, listen, pluck, type Listener } from "./audio";
import { freqOf, nearest, noteName, OPEN, STRINGS, type StringName } from "./theory";

// Locked to one string, listen within 4 semitones of it. The next string over is 5 semitones
// away, so a neighbor ringing along (or taking over as your string fades) can't pull the reading
// to it, and overtones an octave up are far outside. A string more than 4 semitones off needs Auto first.
const WINDOW = 2 ** (4 / 12);

/**
 * Tune each string: the note you're on and how far off (in cents). Tap a string to lock onto it,
 * so the reading stays on that string; Auto picks the closest string.
 */
export default function Tuner({ sensitivity = 1, onMinutes }: { sensitivity?: number; onMinutes?: (m: number) => void }) {
  const [on, setOn] = useState(false);
  const [freq, setFreq] = useState<number | null>(null);
  const [target, setTarget] = useState<StringName | null>(null); // null: Auto
  const targetRef = useRef<StringName | null>(null);
  const [error, setError] = useState("");
  const ref = useRef<Listener | null>(null);
  const recent = useRef<number[]>([]);
  const started = useRef(0);

  const stop = () => {
    ref.current?.stop();
    ref.current = null;
    setOn(false);
    if (started.current) onMinutes?.((performance.now() - started.current) / 60000);
    started.current = 0;
  };
  useEffect(() => () => ref.current?.stop(), []);

  const start = async () => {
    setError("");
    try {
      audio();
      ref.current = await listen(
        (p) => {
          if (!p || p.clarity < 0.85) return;
          // Locked: a median of the last 9 readings (steadier); Auto: the last 5.
          const keep = targetRef.current ? 9 : 5;
          recent.current = [...recent.current.slice(-(keep - 1)), p.freq];
          const sorted = [...recent.current].sort((a, b) => a - b);
          setFreq(sorted[Math.floor(sorted.length / 2)]);
        },
        sensitivity,
        () => {
          const t = targetRef.current;
          if (!t) return null;
          const f = freqOf(OPEN[t]);
          return { minF: f / WINDOW, maxF: f * WINDOW };
        },
      );
      started.current = performance.now();
      setOn(true);
    } catch {
      setError("Allow the microphone to use the tuner.");
    }
  };

  // Lock onto a string (or back to Auto): start the reading fresh so the old string doesn't linger.
  const pick = (s: StringName | null) => {
    targetRef.current = s;
    setTarget(s);
    recent.current = [];
    setFreq(null);
  };

  const n = freq ? nearest(freq) : null;
  // The string you locked onto, or in Auto the open string closest to what you're playing.
  const closest = target ? (freq ? target : null) : freq ? STRINGS.reduce((best, s) => (Math.abs(Math.log2(freq / freqOf(OPEN[s]))) < Math.abs(Math.log2(freq / freqOf(OPEN[best])))) ? s : best, STRINGS[0]) : null;
  const centsOff = freq && closest ? Math.round(1200 * Math.log2(freq / freqOf(OPEN[closest]))) : null;
  const inTune = centsOff !== null && Math.abs(centsOff) <= 5;

  const hint = centsOff === null ? "" : inTune ? "In tune" : Math.abs(centsOff) > 100 ? (centsOff > 0 ? "Way sharp: loosen" : "Way flat: tighten") : centsOff > 0 ? `${centsOff} cents sharp: loosen a little` : `${-centsOff} cents flat: tighten a little`;

  return (
    <Card title="Tuner" sub="Standard 4-string tuning, low to high: E A D G. Tap the string you're tuning so the tuner listens to that one only, then play it open and let it ring.">
      <div className="os-tuner">
        <div className={`os-tuner__display ${inTune ? "ok" : ""} ${on ? "on" : ""}`}>
          {n ? (
            <>
              <strong>{noteName(n.midi)}</strong>
              <span className="os-tuner__hint">{hint}</span>
              <span className="os-small os-muted">{target ? `Tuning the ${target} string` : `${closest} string (auto)`}</span>
            </>
          ) : (
            <span className="os-muted">{on ? (target ? `Play the open ${target} string… (if it's way out of tune and nothing shows, use Auto first)` : "Play an open string…") : "Pick a string, start the tuner, then pluck it."}</span>
          )}
        </div>
        <div className="os-tuner__meter" aria-hidden>
          <span className="os-tuner__mid" />
          {centsOff !== null && Math.abs(centsOff) <= 50 && <span className={`os-tuner__needle ${inTune ? "ok" : ""}`} style={{ left: `${50 + centsOff}%` }} />}
        </div>
        <div className="os-tuner__scale" aria-hidden>
          <span>flat</span>
          <span>in tune</span>
          <span>sharp</span>
        </div>
        <div className="os-tuner__strings" role="radiogroup" aria-label="String to tune">
          <button className={`os-tuner__string os-tuner__auto ${target === null ? "picked" : ""}`} role="radio" aria-checked={target === null} onClick={() => pick(null)} title="Pick the closest string for me">
            <strong>Auto</strong>
            <small>any string</small>
          </button>
          {STRINGS.map((s) => (
            <div key={s} className="os-tuner__pick">
              <button
                className={`os-tuner__string ${target === s ? "picked" : ""} ${closest === s ? "on" : ""} ${closest === s && inTune ? "ok" : ""}`}
                role="radio"
                aria-checked={target === s}
                onClick={() => pick(s)}
                title={`Tune the ${s} string`}
              >
                <strong>{s}</strong>
                <small>{noteName(OPEN[s], true)}</small>
              </button>
              <button className="os-tuner__hear" onClick={() => pluck(OPEN[s], audio().currentTime + 0.02, 1.5)} aria-label={`Hear the ${s} string`} title={`Hear the ${s} string`}>
                <FiVolume2 />
              </button>
            </div>
          ))}
        </div>
        <span className="os-small os-muted os-tuner__tap">Tap a string to tune it; the speaker plays what it should sound like.</span>
        <div className="os-row os-tuner__go">
          {on ? (
            <button className="os-btn os-btn--stop" onClick={stop}>
              <FiSquare /> Stop
            </button>
          ) : (
            <button className="os-btn os-btn--primary" onClick={start}>
              <FiMic /> Start tuner
            </button>
          )}
        </div>
        {error && <ErrorNote text={error} />}
      </div>
    </Card>
  );
}
