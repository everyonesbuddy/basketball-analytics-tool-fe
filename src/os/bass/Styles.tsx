import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowLeft, FiCheck, FiMusic } from "react-icons/fi";
import { Card, ErrorNote } from "../Bits";
import LessonPlayer from "./LessonPlayer";
import { FAMILIES, KEYS, STYLES, grooveLesson, styleBy } from "./grooves";
import type { BassView } from "./types";

const starsFor = (view: BassView | null, styleKey: string, grooveKey: string) => view?.lessons[`groove-${styleKey}-${grooveKey}`]?.stars || 0;

/** Every style, grouped: pick one to see its grooves. */
export function StyleList({ view }: { view: BassView | null }) {
  return (
    <div className="os-page">
      <Card title="Play to any kind of music" sub="Each style is the bass line that sits under that music. Learn its grooves, move them to the key the band or church is in, and jam over the drums.">
        <p className="os-small os-muted os-flat">Tip: when a song starts, listen for the drums first. The drum feel tells you which groove to reach for.</p>
      </Card>
      {FAMILIES.map((fam) => {
        const inFam = STYLES.filter((s) => s.family === fam);
        if (!inFam.length) return null;
        return (
          <Card key={fam} title={fam}>
            <ul className="os-lessons">
              {inFam.map((s) => {
                const passed = s.grooves.filter((g) => starsFor(view, s.key, g.key) >= 2).length;
                return (
                  <li key={s.key}>
                    <Link to={`/bass/styles/${s.key}`} className="os-lesson">
                      <span className={`os-lesson__mark ${passed === s.grooves.length ? "done" : ""}`}>{passed === s.grooves.length ? <FiCheck /> : <FiMusic />}</span>
                      <span className="os-lesson__text">
                        <strong>{s.name}</strong>
                        <span>{s.feel}</span>
                      </span>
                      <span className={`os-tag ${passed === s.grooves.length ? "os-tag--ok" : ""}`} title="Grooves passed">
                        {passed}/{s.grooves.length}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

/** One style: what it feels like, its grooves, a key to play them in, and the player with its drums. */
export function StyleDetail({ view, onSaved }: { view: BassView | null; onSaved: (v: BassView) => void }) {
  const { style: styleKey } = useParams();
  const style = styleBy(styleKey || "");
  const [grooveKey, setGrooveKey] = useState(style?.grooves[0].key || "");
  // Church music lives in flat keys; start gospel in A♭, everything else in A.
  const [keyName, setKeyName] = useState(style?.key === "gospel" ? "A♭" : "A");
  if (!style) return <ErrorNote text="That style isn't here." />;
  const groove = style.grooves.find((g) => g.key === grooveKey) || style.grooves[0];
  const lesson = grooveLesson(style, groove, keyName);
  return (
    <div className="os-page">
      <Link to="/bass/styles" className="os-small">
        <FiArrowLeft /> All styles
      </Link>
      <Card title={style.name} sub={style.feel}>
        <p className="os-small os-muted os-flat">You hear it in: {style.hear}</p>
        <div className="os-row">
          <span className="os-small os-muted">Grooves</span>
          {style.grooves.map((g) => {
            const st = starsFor(view, style.key, g.key);
            return (
              <button key={g.key} className={`os-chip ${g.key === groove.key ? "os-chip--on" : ""}`} onClick={() => setGrooveKey(g.key)}>
                {g.title}
                {st ? ` ${"★".repeat(st)}` : ""}
              </button>
            );
          })}
        </div>
        <div className="os-row">
          <span className="os-small os-muted">Key{style.minor ? " (minor)" : ""}</span>
          {KEYS.map((k) => (
            <button key={k} className={`os-chip ${k === keyName ? "os-chip--on" : ""}`} onClick={() => setKeyName(k)} aria-pressed={k === keyName}>
              {k}
              {style.minor ? "m" : ""}
            </button>
          ))}
        </div>
      </Card>
      <LessonPlayer key={`${lesson.key}-${keyName}`} lesson={lesson} view={view} onSaved={onSaved} drums={groove.drums || style.drums} nav={false} />
    </div>
  );
}
