import { getCombiningClass, isDigit, isMark } from 'unicode-properties';
import GlyphInfo from '../GlyphInfo';

const VARIATION_FEATURES = ['rvrn'];
const COMMON_FEATURES = [
  'abvm',
  'blwm',
  'ccmp',
  'locl',
  'rlig',
  'mark',
  'mkmk',
];
const FRACTIONAL_FEATURES = ['frac', 'numr', 'dnom'];
const HORIZONTAL_FEATURES = [
  'calt',
  'clig',
  'liga',
  'rclt',
  'curs',
  'dist',
  'kern',
];
const VERTICAL_FEATURES = ['vert'];
const DIRECTIONAL_FEATURES = {
  ltr: ['ltra', 'ltrm'],
  rtl: ['rtla'],
};
// Like HarfBuzz, rtlm only applies to glyphs that were not mirrored, so the
// layout engine assigns it to them:
const LOCAL_DIRECTIONAL_FEATURES = {
  ltr: [],
  rtl: ['rtlm'],
};

export class DefaultShaper {
  static scripts = ['latn', 'DFLT'];
  static zeroMarkWidths = 'AFTER_GPOS';
  // Position marks from their Unicode properties if there is no GPOS:
  static fallbackPosition = true;
  // Keep a character that the font has a glyph for when no mark follows it,
  // instead of normalizing it:
  static keepsLoneCharacters = true;
  // GSUB features whose lookups match only within a syllable, like
  // HarfBuzz's F_PER_SYLLABLE
  static perSyllableFeatures = new Set();
  // The features that, like in HarfBuzz, need ZWJ in their input and ZWNJ in
  // their context, where GSUB skips them otherwise:
  static manualZWJ = new Set();
  static manualZWNJ = new Set();
  static plan(plan, glyphs, features) {
    // Plan the features we want to apply
    this.planPreprocessing(plan);
    this.planFeatures(plan);
    this.planPostprocessing(plan, features);

    // Assign the global features to all the glyphs
    plan.assignGlobalFeatures(glyphs);

    // Assign local features to glyphs
    this.assignFeatures(plan, glyphs);
  }

  static planPreprocessing(plan) {
    plan.add({
      global: [...VARIATION_FEATURES, ...DIRECTIONAL_FEATURES[plan.direction]],
      local: [
        ...LOCAL_DIRECTIONAL_FEATURES[plan.direction],
        ...FRACTIONAL_FEATURES,
      ],
    });
  }

  static planFeatures(plan) {
    // Do nothing by default. Let subclasses override this.
  }

  static planPostprocessing(plan, userFeatures) {
    plan.add([...COMMON_FEATURES, ...HORIZONTAL_FEATURES]);
    plan.setFeatureOverrides(userFeatures);
  }

  // @overridable
  static decompose(codePoint) {
    return toCodePoints(String.fromCodePoint(codePoint).normalize('NFD'));
  }

  // @overridable
  static compose(first, second) {
    let composed = toCodePoints(
      String.fromCodePoint(first, second).normalize('NFC'),
    );
    return composed.length === 1 ? composed[0] : null;
  }

  // @overridable
  static reorderMarks(characters, start, end) {
    // To be overridden in shapers that need a script-specific mark order.
  }

  static assignFeatures(plan, glyphs) {
    // Compose canonical equivalents supported by the font before GSUB.
    composeGlyphs(this, plan.font, glyphs);

    // Enable contextual fractions
    for (let i = 0; i < glyphs.length; i++) {
      let glyph = glyphs[i];
      if (glyph.codePoint === 0x2044) {
        // fraction slash
        let start = i;
        let end = i + 1;
        while (start > 0 && isDigit(glyphs[start - 1].codePoint)) start--;
        while (end < glyphs.length && isDigit(glyphs[end].codePoint)) end++;

        // Like HarfBuzz, only form a fraction with digits on both sides.
        if (start === i || end === i + 1) continue;

        for (let j = start; j < i; j++) {
          glyphs[j].features.numr = true;
          glyphs[j].features.frac = true;
        }
        glyph.features.frac = true;
        for (let j = i + 1; j < end; j++) {
          glyphs[j].features.dnom = true;
          glyphs[j].features.frac = true;
        }
        i = end - 1;
      }
    }
  }
}

// Normalize each base + combining-mark cluster using the font's coverage,
// reordering its marks like HarfBuzz.
function composeGlyphs(shaper, font, glyphs) {
  let i = 0;
  while (i < glyphs.length) {
    // A cluster starts at a base glyph, or at a mark that has no base...
    if (glyphs[i].codePoints.length !== 1) {
      i++;
      continue;
    }
    // ...and extends across the combining marks that follow it.
    let end = i + 1;
    while (
      end < glyphs.length &&
      glyphs[end].codePoints.length === 1 &&
      isMark(glyphs[end].codePoint)
    ) {
      end++;
    }
    let input = [];
    for (let j = i; j < end; j++) {
      input.push(glyphs[j].mirror || glyphs[j].codePoint);
    }
    let composed = composeCodePoints(shaper, font, input);
    if (
      composed.length !== input.length ||
      composed.some(({ codePoint }, index) => codePoint !== input[index])
    ) {
      // At this stage the glyphs only differ in rtlm, which a mirrored base
      // does not have, so the rebuilt base (precomposed or not) inherits the
      // features of the base and any leftover marks those of the marks. A
      // mirrored base keeps the code points of the text.
      let replacement = composed.map(({ codePoint: cp }, index) => {
        let { features } = index === 0 ? glyphs[i] : glyphs[end - 1];
        let codePoints = [cp];
        if (index === 0 && glyphs[i].mirror) {
          codePoints =
            cp === input[0]
              ? [...glyphs[i].codePoints]
              : originalCodePoints(glyphs, i, end, composed);
        }
        let { id } = font.glyphForCodePoint(cp);
        return new GlyphInfo(font, id, codePoints, features, cp);
      });
      glyphs.splice(i, end - i, ...replacement);
    }
    composed.forEach(({ blocksReordering }, index) => {
      glyphs[i + index].blocksReordering = blocksReordering;
    });
    i += composed.length;
  }
}

// The code points of the text for a mirrored base that composition rebuilt:
// its own, composed with the marks that its mirror absorbed.
function originalCodePoints(glyphs, start, end, composed) {
  let marks = glyphs.slice(start + 1, end).map((glyph) => glyph.codePoints[0]);
  for (let leftover of composed.slice(1)) {
    let index = marks.indexOf(leftover.codePoint);
    if (index !== -1) marks.splice(index, 1);
  }
  let text = String.fromCodePoint(glyphs[start].codePoints[0], ...marks);
  return toCodePoints(text.normalize('NFC'));
}

function toCodePoints(string) {
  return Array.from(string, (char) => char.codePointAt(0));
}

function composeCodePoints(shaper, font, codePoints) {
  // A supported singleton should retain its glyph, including characters
  // excluded from canonical composition whose NFC spelling is different.
  if (
    shaper.keepsLoneCharacters &&
    codePoints.length === 1 &&
    font.hasGlyphForCodePoint(codePoints[0])
  ) {
    return codePoints.map(normalizationChar);
  }

  let hasGlyph = (part) => font.hasGlyphForCodePoint(part.codePoint);
  let decomposed = [];
  for (let cp of codePoints) {
    let parts = shaper.decompose(cp).map(normalizationChar);
    if (!parts.every(hasGlyph)) {
      // Some fonts only provide a partial composition (e.g. ccedilla but
      // no separate cedilla). Do not introduce missing glyphs by decomposing.
      parts = recompose(shaper, font, parts);
      if (!parts.every(hasGlyph)) parts = [normalizationChar(cp)];
    }
    decomposed.push(...parts);
  }

  // Sort each run of marks by combining class, without moving marks across a
  // starter (class zero, including CGJ). The sort is stable, so equal classes
  // retain their relative order:
  for (let start = 0; start < decomposed.length; start++) {
    if (decomposed[start].combiningClass > 0) {
      let end = start + 1;
      while (end < decomposed.length && decomposed[end].combiningClass > 0) {
        end++;
      }
      let marks = decomposed
        .slice(start, end)
        .sort((a, b) => a.combiningClass - b.combiningClass);
      decomposed.splice(start, marks.length, ...marks);
      shaper.reorderMarks(decomposed, start, end);
      start = end;
    }
  }

  // Like HarfBuzz, matching skips a CGJ unless the marks around it would have
  // changed their order without it:
  for (let i = 1; i < decomposed.length - 1; i++) {
    let next = decomposed[i + 1].combiningClass;
    decomposed[i].blocksReordering =
      decomposed[i].codePoint === 0x034f &&
      next > 0 &&
      decomposed[i - 1].combiningClass > next;
  }

  return recompose(shaper, font, decomposed);
}

function recompose(shaper, font, characters) {
  let result = [];
  let starter = 0;
  let lastClass = 0;
  for (let character of characters) {
    let { codePoint, combiningClass } = character;
    if (
      result.length > 0 &&
      isMark(codePoint) &&
      (lastClass === 0 || lastClass < combiningClass)
    ) {
      let composite = shaper.compose(result[starter].codePoint, codePoint);
      if (composite && font.hasGlyphForCodePoint(composite)) {
        result[starter].codePoint = composite;
        continue;
      }
    }
    if (combiningClass === 0) starter = result.length;
    result.push(character);
    lastClass = combiningClass;
  }
  return result;
}

// unicode-properties exposes names; reordering and composition blocking need
// numeric classes.
const COMBINING_CLASSES = {
  Not_Reordered: 0,
  Overlay: 1,
  Nukta: 7,
  Kana_Voicing: 8,
  Virama: 9,
  Attached_Below_Left: 200,
  Attached_Below: 202,
  Attached_Above: 214,
  Attached_Above_Right: 216,
  Below_Left: 218,
  Below: 220,
  Below_Right: 222,
  Left: 224,
  Right: 226,
  Above_Left: 228,
  Above: 230,
  Above_Right: 232,
  Double_Below: 233,
  Double_Above: 234,
  Iota_Subscript: 240,
};

// HarfBuzz's modified combining classes, which order marks the way fonts
// expect: Hebrew points as in the SBL Hebrew manual, Arabic shadda before the
// vowels, Telugu length marks and Thai sara u / uu before the virama, and
// Tibetan sign u before sign i.
const MODIFIED_COMBINING_CLASSES = {
  10: 22,
  11: 15,
  12: 16,
  13: 17,
  14: 23,
  15: 18,
  16: 19,
  17: 20,
  18: 21,
  19: 14,
  20: 24,
  21: 12,
  22: 25,
  23: 13,
  24: 10,
  25: 11,
  27: 28,
  28: 29,
  29: 30,
  30: 31,
  31: 32,
  32: 33,
  33: 27,
  84: 4,
  91: 5,
  103: 3,
  130: 132,
  132: 131,
};

// Tai Tham sakot and Tibetan padma go after all other marks, Tibetan
// tsa -phru before the vowel signs:
const MODIFIED_COMBINING_CLASSES_BY_CODE_POINT = {
  0x1a60: 254,
  0x0fc6: 254,
  0x0f39: 127,
};

function normalizationChar(codePoint) {
  let name = getCombiningClass(codePoint);
  let combiningClass = name.startsWith('CCC')
    ? Number(name.slice(3))
    : COMBINING_CLASSES[name];
  return {
    codePoint,
    blocksReordering: false,
    combiningClass:
      MODIFIED_COMBINING_CLASSES_BY_CODE_POINT[codePoint] ??
      MODIFIED_COMBINING_CLASSES[combiningClass] ??
      combiningClass,
  };
}
