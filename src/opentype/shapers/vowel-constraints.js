import GlyphInfo from '../GlyphInfo';
import sequences from './generated/vowel-constraints.js';

const SEQUENCES = new Map();
for (let [first, ...rest] of sequences) {
  if (!SEQUENCES.has(first)) SEQUENCES.set(first, []);
  SEQUENCES.get(first).push(rest);
}

/**
 * Inserts a dotted circle into vowel sequences that look like another vowel,
 * before their last character, like HarfBuzz.
 */
export function insertVowelCircles(font, glyphs) {
  let dottedCircle = font.glyphForCodePoint(0x25cc).id;
  if (!dottedCircle) return;

  for (let i = 0; i < glyphs.length; i++) {
    let last = findSequenceEnd(glyphs, i);
    if (last !== -1) {
      // It isn't in the text, so it represents none:
      let features = { ...glyphs[i].features };
      glyphs.splice(
        last,
        0,
        new GlyphInfo(font, dottedCircle, [], features, 0x25cc),
      );
      i = last + 1;
    }
  }
}

// Returns the index of the last glyph of a sequence that starts at the given
// one, or -1. Default ignorables between its characters don't matter.
function findSequenceEnd(glyphs, start) {
  for (let rest of SEQUENCES.get(glyphs[start].codePoint) ?? []) {
    let index = start;
    let matches = rest.every((codePoint) => {
      do index++;
      while (glyphs[index]?.isDefaultIgnorable);
      return glyphs[index]?.codePoint === codePoint;
    });
    if (matches) return index;
  }
  return -1;
}
