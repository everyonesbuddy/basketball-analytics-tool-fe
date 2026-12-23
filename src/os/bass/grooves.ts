/**
 * Bass lines by style: the grooves that sit under each kind of music, so you
 * can play along to whatever is going on (church, a highlife band, a blues
 * jam). Every groove is an original pattern in the style, written in A
 * (or A minor) in the lesson note format, and can be moved to any key.
 *
 * Each style has a drum beat in its feel (audio.ts DrumPattern): one bar,
 * "x" = hit. grid 16 = straight sixteenths, 12 = triplet (shuffle, swing).
 */
import type { DrumPattern } from "./audio";
import type { Lesson } from "./lessons";
import { OPEN, STRINGS, type StringName } from "./theory";

export interface Groove {
  key: string;
  title: string;
  concept: string;
  chords: string; // the chords it walks through, in A
  bpm: number;
  notes: string;
  tip?: string;
  drums?: DrumPattern; // when it differs from the style's
}

export interface Style {
  key: string;
  name: string;
  family: string;
  feel: string; // what makes it this style, in a line or two
  hear: string; // where you hear it
  minor?: boolean; // grooves are in A minor
  drums: DrumPattern;
  grooves: Groove[];
}

const EIGHTH_HATS = "x.x.x.x.x.x.x.x.";
const BACKBEAT = "....x.......x...";
const SHUFFLE_HATS = "x.xx.xx.xx.x";

const rep = (bar: string, n: number) => Array.from({ length: n }, () => bar).join(" | ");

export const FAMILIES = ["Africa", "Caribbean", "Church", "Soul and R&B", "Blues and jazz", "Rock, pop and country", "Hip-hop", "Latin"];

export const STYLES: Style[] = [
  {
    key: "makossa",
    name: "Makossa",
    family: "Africa",
    feel: "From Cameroon. The bass is a lead voice: busy, melodic runs up and down the chord, always moving, never stiff.",
    hear: "Douala dance bands, Manu Dibango's era and the makossa that followed.",
    drums: { grid: 16, kick: "x.....x.x.....x.", snare: BACKBEAT, hat: "x.xxx.xxx.xxx.xx" },
    grooves: [
      {
        key: "rolling",
        title: "Rolling arpeggio",
        concept: "Up the chord and back down, with a quick double note in the middle.",
        chords: "A · D · E · A",
        bpm: 104,
        notes:
          "E5-0.5 A4-0.5 A7-0.5 D7-0.5 r-0.25 D7-0.25 A7-0.5 A4-0.5 E5-0.5 | A5-0.5 D4-0.5 D7-0.5 G7-0.5 r-0.25 G7-0.25 D7-0.5 D4-0.5 A5-0.5 | A7-0.5 D6-0.5 D9-0.5 G9-0.5 r-0.25 G9-0.25 D9-0.5 D6-0.5 A7-0.5 | E5-0.5 A4-0.5 A7-0.5 D7-0.5 r-0.25 D7-0.25 A7-0.5 A4-0.5 E5-0.5",
        tip: "Keep it light and even; the speed comes from relaxed fingers.",
      },
      {
        key: "runs",
        title: "Sixteenth-note runs",
        concept: "The busy makossa line: four notes a beat, with gaps that make it dance.",
        chords: "A · E",
        bpm: 92,
        notes:
          "E5-0.25 E5-0.25 r-0.25 E5-0.25 A7-0.25 r-0.25 D7-0.25 A7-0.25 E5-0.25 r-0.25 A4-0.25 A7-0.25 D7-0.25 D9-0.25 D7-0.25 A7-0.25 | A7-0.25 A7-0.25 r-0.25 A7-0.25 D9-0.25 r-0.25 G9-0.25 D9-0.25 A7-0.25 r-0.25 D6-0.25 D9-0.25 G9-0.25 G11-0.25 G9-0.25 D9-0.25",
        tip: "Start at 70 bpm. Makossa players get to 120 and up, but clean first.",
      },
    ],
  },
  {
    key: "soukous",
    name: "Soukous and rumba",
    family: "Africa",
    feel: "From Congo. Rumba is slow and sweet; the seben (the dance part) speeds up into a driving root-and-fifth pulse.",
    hear: "Congolese rumba and soukous bands, and the dance part of many African church songs.",
    drums: { grid: 16, kick: "x...x...x...x...", snare: "..x...x...x...x.", hat: "xxxxxxxxxxxxxxxx" },
    grooves: [
      {
        key: "rumba",
        title: "Rumba walk",
        concept: "Root, then a little climb and a held note, chord by chord.",
        chords: "A · D · E · A",
        bpm: 96,
        notes: "E5-1 A4-0.5 A7-0.5 r-0.5 A7-0.5 A4-1 | A5-1 D4-0.5 D7-0.5 r-0.5 D7-0.5 D4-1 | A7-1 D6-0.5 D9-0.5 r-0.5 D9-0.5 D6-1 | E5-1 A4-0.5 A7-0.5 r-0.5 A7-0.5 A4-1",
        drums: { grid: 16, kick: "x.....x.x.......", rim: "...x..x....x..x.", hat: EIGHTH_HATS },
      },
      {
        key: "seben",
        title: "Seben pulse",
        concept: "The fast part: root and fifth in eighth notes, with a breath on beat 3.",
        chords: "A · E",
        bpm: 124,
        notes: rep("E5-0.5 E5-0.5 A7-0.5 E5-0.5 r-0.5 E5-0.5 A7-0.5 E5-0.5 | A7-0.5 A7-0.5 D9-0.5 A7-0.5 r-0.5 A7-0.5 D9-0.5 A7-0.5", 2),
      },
    ],
  },
  {
    key: "highlife",
    name: "Highlife",
    family: "Africa",
    feel: "From Ghana and Nigeria. Bright and bouncy: a short push before each chord and a melodic walk between them.",
    hear: "Highlife bands, palm-wine guitar music, and a lot of West African church praise.",
    drums: { grid: 16, kick: "x.....x.x.......", rim: "..x...x...x..x..", hat: EIGHTH_HATS },
    grooves: [
      {
        key: "bounce",
        title: "Highlife bounce",
        concept: "Long-short on the root, a rest, then up the chord.",
        chords: "A · D · E · A",
        bpm: 108,
        notes: "E5-0.75 E5-0.25 r-0.5 A4-0.5 A7-1 A4-1 | A5-0.75 A5-0.25 r-0.5 D4-0.5 D7-1 D4-1 | A7-0.75 A7-0.25 r-0.5 D6-0.5 D9-1 D6-1 | E5-0.75 E5-0.25 r-0.5 A4-0.5 A7-1 A4-1",
      },
      {
        key: "palmwine",
        title: "Palm-wine walk",
        concept: "Quarter notes walking each chord: root, third, fifth, third.",
        chords: "A · D · E · A",
        bpm: 100,
        notes: "E5 A4 A7 A4 | A5 D4 D7 D4 | A7 D6 D9 D6 | E5 A4 A7-0.5 A4-0.5 E5",
      },
    ],
  },
  {
    key: "afrobeats",
    name: "Afrobeats and Afrobeat",
    family: "Africa",
    minor: true,
    feel: "Modern Afrobeats rides a 3-3-2 pulse; Fela's Afrobeat repeats one tight, funky phrase for minutes.",
    hear: "Lagos and Accra pop today, and Afrobeat bands in the Fela tradition.",
    drums: { grid: 16, kick: "x..x..x.x..x..x.", rim: "....x..x....x...", hat: EIGHTH_HATS },
    grooves: [
      {
        key: "332",
        title: "3-3-2 groove",
        concept: "Three, three, two: the pulse under most Afrobeats songs.",
        chords: "Am · Dm · Am · G",
        bpm: 104,
        notes: "E5-0.75 E5-0.75 E5-0.5 r-0.5 E8-0.5 A5-0.5 E8-0.5 | A5-0.75 A5-0.75 A5-0.5 r-0.5 A8-0.5 D5-0.5 A8-0.5 | E5-0.75 E5-0.75 E5-0.5 r-0.5 E8-0.5 A5-0.5 E8-0.5 | E3-0.75 E3-0.75 E3-0.5 r-0.5 E5-0.5 A2-0.5 A5-0.5",
      },
      {
        key: "fela",
        title: "Afrobeat phrase",
        concept: "One phrase, played the same way every time: that's the job.",
        chords: "Am",
        bpm: 112,
        notes: rep("E5-0.5 r-0.25 E5-0.25 E8-0.5 r-0.5 A5-0.25 A5-0.25 r-0.5 A7-0.5 E8-0.5 | E5-0.5 r-0.25 E5-0.25 E8-0.5 r-0.5 A7-0.5 A5-0.5 E8-0.5 E5-0.25 r-0.25", 2),
        drums: { grid: 16, kick: "x.....x...x.....", snare: "....x.......x..x", hat: "xxxxxxxxxxxxxxxx" },
      },
    ],
  },
  {
    key: "reggae",
    name: "Reggae",
    family: "Caribbean",
    minor: true,
    feel: "Heavy, round and relaxed. In one drop, beat one is empty; in steppers, the kick hits every beat and the bass pushes.",
    hear: "Roots reggae, lovers rock and dub.",
    drums: { grid: 16, kick: "........x.......", rim: "........x.......", hat: EIGHTH_HATS },
    grooves: [
      {
        key: "one-drop",
        title: "One drop",
        concept: "Miss beat one on purpose and lean on the rest.",
        chords: "Am · Dm",
        bpm: 76,
        notes: rep("r-0.5 E5-0.5 E5-1 r-0.5 E8-0.5 A5-1 | r-0.5 A5-0.5 A5-1 r-0.5 E8-0.5 E5-1", 2),
        tip: "Play behind the beat and let notes ring into the rests only when written.",
      },
      {
        key: "steppers",
        title: "Steppers",
        concept: "Eighth notes that walk, over a kick on every beat.",
        chords: "Am · Dm",
        bpm: 80,
        notes: rep("E5-0.5 E5-0.5 E8-0.5 E5-0.5 A5-0.5 E8-0.5 E5-0.5 r-0.5 | A5-0.5 A5-0.5 A7-0.5 A5-0.5 E8-0.5 E5-0.5 E8-0.5 r-0.5", 2),
        drums: { grid: 16, kick: "x...x...x...x...", rim: "....x.......x...", hat: "..x...x...x...x." },
      },
    ],
  },
  {
    key: "gospel",
    name: "Gospel and church",
    family: "Church",
    feel: "The bass carries the congregation: octaves in a praise shuffle, long warm notes in worship, and walk-ups that lead every change.",
    hear: "Praise and worship, choir songs, and the praise break when the church gets up.",
    drums: { grid: 12, kick: "x.....x.....", snare: "...x.....x..", hat: SHUFFLE_HATS },
    grooves: [
      {
        key: "praise-shuffle",
        title: "Praise shuffle",
        concept: "Root and octave in a long-short shuffle: the praise-break engine.",
        chords: "A · D · E · A",
        bpm: 116,
        notes: "E5-0.667 E5-0.333 D7-0.667 D7-0.333 E5-0.667 E5-0.333 D7-0.667 A7-0.333 | A5-0.667 A5-0.333 G7-0.667 G7-0.333 A5-0.667 A5-0.333 G7-0.667 D7-0.333 | A7-0.667 A7-0.333 G9-0.667 G9-0.333 A7-0.667 A7-0.333 G9-0.667 D9-0.333 | E5-0.667 E5-0.333 D7-0.667 D7-0.333 E5-0.667 E5-0.333 D7-0.667 A7-0.333",
        tip: "Most church songs are in flat keys: try A♭, E♭ and B♭.",
      },
      {
        key: "worship",
        title: "Worship ballad",
        concept: "Long notes that step down: 1, then 7, 6, 4. Leave room for the singers.",
        chords: "A · E/G# · F#m · D",
        bpm: 66,
        notes: "E5-3 E5-0.5 E4-0.5 | E4-3 E4-0.5 E2-0.5 | E2-3 E2-0.5 E0-0.5 | A5-2 A5-1 A4-0.5 E7-0.5",
        drums: { grid: 16, kick: "x.........x.....", snare: "........x.......", hat: EIGHTH_HATS },
      },
      {
        key: "turnaround",
        title: "2-5-1 turnaround",
        concept: "The walk that ends a song or brings it round again: ii, V, I.",
        chords: "Bm · E · A · A",
        bpm: 84,
        notes: "E7 A5 A9 D7 | A7 D6 D9 D7 | E5-2 A4 A2 | E5-4",
        drums: { grid: 12, kick: "x.....x.....", snare: "...x.....x..", hat: "x..x..x..x.." },
      },
    ],
  },
  {
    key: "soul",
    name: "R&B and soul",
    family: "Soul and R&B",
    feel: "Motown bass walks and leads into every chord with a passing note. Neo-soul sits back, late and loose, with space.",
    hear: "Motown, classic soul, R&B ballads and neo-soul.",
    drums: { grid: 16, kick: "x...x...x...x...", snare: BACKBEAT, hat: EIGHTH_HATS },
    grooves: [
      {
        key: "motown",
        title: "Motown walk",
        concept: "Every bar ends with a note that leads to the next chord.",
        chords: "A · F#m · D · E",
        bpm: 104,
        notes: "E5-1 E5-0.5 A4-0.5 A7-1 E4-0.5 E3-0.5 | E2-1 E2-0.5 A0-0.5 A4-1 A3-0.5 A4-0.5 | A5-1 A5-0.5 D4-0.5 D7-1 A5-0.5 A6-0.5 | A7-1 A7-0.5 D6-0.5 D9-1 A7-0.5 E4-0.5",
      },
      {
        key: "neo-soul",
        title: "Neo-soul pocket",
        concept: "Short notes, rests, and a lazy feel. Less is more.",
        chords: "Am7 · D9",
        bpm: 78,
        notes: rep("E5-0.75 r-0.25 E5-0.5 E8-0.5 r-0.5 A5-0.5 A7-0.5 E8-0.5 | A5-0.75 r-0.25 A5-0.5 D7-0.5 r-0.5 D5-0.5 A7-0.5 A8-0.5", 2),
        drums: { grid: 16, kick: "x.....x...x.....", snare: BACKBEAT, hat: EIGHTH_HATS },
      },
    ],
  },
  {
    key: "blues",
    name: "Blues",
    family: "Blues and jazz",
    feel: "The shuffle: long-short eighths. The boogie line climbs root, 3rd, 5th, 6th, flat 7th and back down.",
    hear: "Blues jams, old-school rock and roll, and a lot of church shouts.",
    drums: { grid: 12, kick: "x.....x.....", snare: "...x.....x..", hat: SHUFFLE_HATS },
    grooves: [
      {
        key: "boogie",
        title: "Shuffle boogie",
        concept: "Up the chord on one bar, down on the next, in a shuffle.",
        chords: "A · A · D · D",
        bpm: 100,
        notes:
          "E5-0.667 E5-0.333 A4-0.667 A4-0.333 A7-0.667 A7-0.333 A9-0.667 A9-0.333 | A10-0.667 A10-0.333 A9-0.667 A9-0.333 A7-0.667 A7-0.333 A4-0.667 A4-0.333 | A5-0.667 A5-0.333 D4-0.667 D4-0.333 D7-0.667 D7-0.333 D9-0.667 D9-0.333 | D10-0.667 D10-0.333 D9-0.667 D9-0.333 D7-0.667 D7-0.333 D4-0.667 D4-0.333",
      },
      {
        key: "slow",
        title: "Slow blues",
        concept: "Twelve notes a bar, three per beat: the slow 12/8 feel.",
        chords: "A · D · A · E",
        bpm: 56,
        notes:
          "E5-0.3333 E5-0.3333 E5-0.3333 A4-0.3333 A4-0.3333 A4-0.3333 A7-0.3333 A7-0.3333 A7-0.3333 A9-0.3333 A10-0.3333 A9-0.3333 | A5-0.3333 A5-0.3333 A5-0.3333 D4-0.3333 D4-0.3333 D4-0.3333 D7-0.3333 D7-0.3333 D7-0.3333 D9-0.3333 D10-0.3333 D9-0.3333 | E5-0.3333 E5-0.3333 E5-0.3333 A4-0.3333 A4-0.3333 A4-0.3333 A7-0.3333 A7-0.3333 A7-0.3333 A9-0.3333 A10-0.3333 A9-0.3333 | A7-0.3333 A7-0.3333 A7-0.3333 D6-0.3333 D6-0.3333 D6-0.3333 D9-0.3333 D9-0.3333 D9-0.3333 D11-0.3333 D12-0.3333 D11-0.3333",
        drums: { grid: 12, kick: "x.....x.....", snare: "...x.....x..", hat: "xxxxxxxxxxxx" },
      },
    ],
  },
  {
    key: "jazz",
    name: "Jazz walking",
    family: "Blues and jazz",
    feel: "One note on every beat, walking from chord to chord, landing on the root at each change.",
    hear: "Jazz standards, big band, and jazz-flavoured church music.",
    drums: { grid: 12, hat: "x..x.xx..x.x", rim: "...x.....x.." },
    grooves: [
      {
        key: "two-feel",
        title: "Two-feel",
        concept: "Two notes a bar, root and fifth: how a jazz tune often starts.",
        chords: "Bm7 · E7 · A · A",
        bpm: 100,
        notes: "E7-2 A9-2 | A7-2 D9-2 | E5-2 A7-2 | E5-2 A3-2",
      },
      {
        key: "walk",
        title: "Walking ii–V–I",
        concept: "Four notes a bar: chord tones, then a step that leads to the next root.",
        chords: "Bm7 · E7 · A · A",
        bpm: 120,
        notes: "E7 A5 A9 D7 | A7 D6 D9 A5 | E5 A4 A7 A9 | D7 A9 A7 A3",
      },
    ],
  },
  {
    key: "funk",
    name: "Funk",
    family: "Soul and R&B",
    feel: "Tight sixteenths, hard stops, and everything pointing at beat one.",
    hear: "Funk, disco, go-go and a lot of gospel and R&B grooves.",
    drums: { grid: 16, kick: "x.....x...x..x..", snare: "....x..x.x..x...", hat: EIGHTH_HATS },
    grooves: [
      {
        key: "sixteenths",
        title: "Funk sixteenths",
        concept: "Four notes per beat, with rests for punch.",
        chords: "A7",
        bpm: 84,
        notes: rep("E5-0.25 E5-0.25 r-0.25 D7-0.25 r-0.25 E5-0.25 D7-0.25 r-0.25 E5-0.25 r-0.25 E5-0.25 E8-0.25 r-0.25 A5-0.25 E8-0.25 r-0.25", 2),
      },
      {
        key: "the-one",
        title: "On the one",
        concept: "A big note on beat one, then short punches.",
        chords: "A7",
        bpm: 100,
        notes: rep("E5-0.75 r-0.25 r-0.5 E5-0.25 E7-0.25 r-0.25 E5-0.25 D5-0.5 D7-0.25 r-0.25 A7-0.25 E5-0.25", 2),
      },
    ],
  },
  {
    key: "rock",
    name: "Rock and pop",
    family: "Rock, pop and country",
    feel: "Steady eighth notes that lock with the kick, or roots that leave room for the song.",
    hear: "Rock, pop, worship bands and most radio songs.",
    drums: { grid: 16, kick: "x.......x.x.....", snare: BACKBEAT, hat: EIGHTH_HATS },
    grooves: [
      {
        key: "eighths",
        title: "Driving eighths",
        concept: "Eight notes a bar on the root. Even, strong, no gaps.",
        chords: "A · F#m · D · E",
        bpm: 120,
        notes: ["E5", "E2", "A5", "A7"].map((n) => Array.from({ length: 8 }, () => `${n}-0.5`).join(" ")).join(" | "),
      },
      {
        key: "ballad",
        title: "Pop ballad",
        concept: "Root, a short push, and one note that leads into the next chord.",
        chords: "A · E · F#m · D",
        bpm: 76,
        notes: "E5-1.5 E5-0.5 r-0.5 E5-0.5 A7-1 | A7-1.5 A7-0.5 r-0.5 A7-0.5 E4-1 | E2-1.5 E2-0.5 r-0.5 E2-0.5 A4-1 | A5-1.5 A5-0.5 r-0.5 A5-0.5 E4-1",
      },
    ],
  },
  {
    key: "country",
    name: "Country",
    family: "Rock, pop and country",
    feel: "Boom-chick: root on beat 1, fifth on beat 3, and short walks between chords.",
    hear: "Country, bluegrass, and old hymns played with a band.",
    drums: { grid: 16, kick: "x.......x.......", snare: BACKBEAT, hat: EIGHTH_HATS },
    grooves: [
      {
        key: "boom-chick",
        title: "Root and fifth",
        concept: "Root, then the fifth below it. The drums fill the gaps.",
        chords: "A · D · E · A",
        bpm: 110,
        notes: "E5 r E0 r | A5 r A0 r | A7 r E7 r | E5 r E0 r",
      },
      {
        key: "walk-up",
        title: "Walk-ups",
        concept: "Root and fifth, then three steps that lead into the next chord.",
        chords: "A · A · D · E",
        bpm: 104,
        notes: "E5-2 E0-2 | E5 E0 E7 A4 | A5 A0 A5 A6 | A7 E7 A7 E4",
      },
    ],
  },
  {
    key: "hiphop",
    name: "Hip-hop",
    family: "Hip-hop",
    minor: true,
    feel: "Few notes, held long, locked to the kick drum. Boom bap swings; trap sits half-time with long 808 notes.",
    hear: "Hip-hop, trap, and modern gospel and R&B that borrow its drums.",
    drums: { grid: 16, kick: "x......x..x.....", snare: BACKBEAT, hat: EIGHTH_HATS },
    grooves: [
      {
        key: "boom-bap",
        title: "Boom bap",
        concept: "A long root, then a quick pickup into the next bar.",
        chords: "Am · Dm",
        bpm: 90,
        notes: rep("E5-1.5 r-0.5 r-0.75 E5-0.25 E8-1 | A5-1.5 r-0.5 r-0.5 A5-0.5 E8-0.5 E7-0.5", 2),
      },
      {
        key: "808",
        title: "Trap 808",
        concept: "Half-time: long notes that ring, with a few quick ones.",
        chords: "Am · F · G",
        bpm: 70,
        notes: rep("E5-2.5 E5-0.5 E3-1 | E1-2 r-0.5 E1-0.5 E3-0.75 E5-0.25", 2),
        drums: { grid: 16, kick: "x.........x.....", snare: "........x.......", hat: "xxxxxxxxxxxxxxxx" },
      },
    ],
  },
  {
    key: "latin",
    name: "Latin",
    family: "Latin",
    feel: "Salsa's tumbao skips beat one and lands early on the next chord. Bossa nova rocks between root and fifth.",
    hear: "Salsa, son, bossa nova and Latin jazz.",
    drums: { grid: 16, rim: "x..x..x...x.x...", kick: "...x.......x....", hat: EIGHTH_HATS },
    grooves: [
      {
        key: "tumbao",
        title: "Tumbao",
        concept: "Nothing on beat one: notes on the and of 2 and on 4, a step ahead of the chord.",
        chords: "A · E",
        bpm: 96,
        notes: rep("r-1.5 E5-1.5 A7-1 | r-1.5 A7-1.5 E5-1", 2),
        tip: "It feels wrong for a week, then it feels like home.",
      },
      {
        key: "bossa",
        title: "Bossa nova",
        concept: "Root (long), fifth (short), fifth (long), root (short).",
        chords: "A · D",
        bpm: 120,
        notes: rep("E5-1.5 A7-0.5 A7-1.5 E5-0.5 | A5-1.5 D7-0.5 D7-1.5 A5-0.5", 2),
        drums: { grid: 16, rim: "x..x..x...x..x..", kick: "x..x....x..x....", hat: EIGHTH_HATS },
      },
    ],
  },
];

/** Key names, flats the way church and band charts write them. */
export const KEYS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const A_INDEX = 9;

/** Semitones from A to this key, kept between -5 and +6 so lines stay near where they were written. */
export function shiftTo(keyName: string): number {
  const i = KEYS.indexOf(keyName);
  if (i < 0) return 0;
  let d = i - A_INDEX;
  if (d < -5) d += 12;
  if (d > 6) d -= 12;
  return d;
}

const LOW = STRINGS[0];
const HIGH = STRINGS[STRINGS.length - 1];
const MAX_FRET = 17;

/**
 * Move a line by some semitones. Each note stays on its string if it can;
 * below the nut it moves to the next lower string (or up an octave on the E
 * string), and past fret 17 to the next higher string.
 */
export function transpose(notes: string, semis: number): string {
  if (!semis) return notes;
  return notes
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const m = /^([EADG])(\d{0,2})((?:-\d+(?:\.\d+)?)?)$/.exec(tok);
      if (!m) return tok; // rests and bar lines
      let s = m[1] as StringName;
      let fret = Number(m[2] || 0) + semis;
      while (fret < 0) {
        if (s === LOW) fret += 12;
        else {
          const lower = STRINGS[STRINGS.indexOf(s) - 1];
          fret += OPEN[s] - OPEN[lower];
          s = lower;
        }
      }
      while (fret > MAX_FRET && s !== HIGH) {
        const higher = STRINGS[STRINGS.indexOf(s) + 1];
        fret -= OPEN[higher] - OPEN[s];
        s = higher;
      }
      return `${s}${fret}${m[3]}`;
    })
    .join(" ");
}

/** Chord names moved to a key ("A · F#m · D" in A becomes "A♭ · Fm · D♭" in A♭). */
const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export function chordsIn(chords: string, semis: number): string {
  if (!semis) return chords;
  return chords.replace(/\b([A-G])([#b]?)/g, (_, l: string, acc: string) => {
    const i = (SHARPS.indexOf(l) + (acc === "#" ? 1 : acc === "b" ? -1 : 0) + 12) % 12;
    return KEYS[(i + semis + 12) % 12];
  });
}

export const styleBy = (key: string) => STYLES.find((s) => s.key === key) || null;

/** A groove in a key, as a lesson the player can run (progress saves per groove). */
export function grooveLesson(style: Style, groove: Groove, keyName: string): Lesson {
  const semis = shiftTo(keyName);
  const keyLabel = `${keyName}${style.minor ? " minor" : ""}`;
  return {
    key: `groove-${style.key}-${groove.key}`,
    level: 0,
    title: `${style.name}: ${groove.title}`,
    concept: groove.concept,
    explain: [`In ${keyLabel}. Chords: ${chordsIn(groove.chords, semis)}.`, `Starts at ${groove.bpm} bpm; slow it down until it's clean, then build up.`],
    bpm: groove.bpm,
    beatsPerBar: 4,
    notes: transpose(groove.notes, semis),
    tip: groove.tip,
  };
}
