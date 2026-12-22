import { getCategory, isMark } from 'unicode-properties';
import OTProcessor from './OTProcessor';
import { isDefaultIgnorable } from '../utils';

export default class GlyphInfo {
  constructor(font, id, codePoints = [], features, codePoint = codePoints[0]) {
    this._font = font;
    // The text this glyph represents, and the code point the shapers work
    // with, which differ once a shaper decomposes a character:
    this.codePoints = codePoints;
    this.codePoint = codePoint;
    this.id = id;

    this.features = {};
    if (Array.isArray(features)) {
      for (let i = 0; i < features.length; i++) {
        let feature = features[i];
        this.features[feature] = true;
      }
    } else if (typeof features === 'object') {
      Object.assign(this.features, features);
    }

    this.ligatureID = null;
    this.ligatureComponent = null;
    this.isLigated = false;
    this.cursiveAttachment = null;
    this.markAttachment = null;
    this.shaperInfo = null;
    this.substituted = false;
    this.isMultiplied = false;
    // Whether this is a combining grapheme joiner that kept marks from being
    // reordered, set in normalization:
    this.blocksReordering = false;
    // The mirror of this glyph's character in right-to-left text, set before
    // normalization, which composes it instead of the character like
    // HarfBuzz. Glyphs that shaping creates later have 0.
    this.mirror = 0;
  }

  get id() {
    return this._id;
  }

  set id(id) {
    this._id = id;
    this.substituted = true;

    let GDEF = this._font.GDEF;
    if (GDEF && GDEF.glyphClassDef) {
      // TODO: clean this up
      let classID = OTProcessor.prototype.getClassID(id, GDEF.glyphClassDef);
      this.isBase = classID === 1;
      this.isLigature = classID === 2;
      this.isMark = classID === 3;
      this.markAttachmentType = GDEF.markAttachClassDef
        ? OTProcessor.prototype.getClassID(id, GDEF.markAttachClassDef)
        : 0;
    } else {
      // Like HarfBuzz, only make non-spacing marks into marks, and never
      // default ignorables such as the combining grapheme joiner. A mark
      // represents only marks in the text, or none, as the first parts of a
      // decomposed mark:
      this.isMark =
        this.codePoint !== undefined &&
        getCategory(this.codePoint) === 'Mn' &&
        !isDefaultIgnorable(this.codePoint) &&
        this.codePoints.every(isMark);
      this.isBase = !this.isMark;
      this.isLigature = this.codePoints.length > 1;
      this.markAttachmentType = 0;
    }
  }

  get isDefaultIgnorable() {
    // Like HarfBuzz, a default ignorable that GSUB substituted is a glyph like
    // any other, e.g. a soft hyphen replaced by its `case` form:
    return !this.substituted && isDefaultIgnorable(this.codePoint);
  }

  copy() {
    return new GlyphInfo(
      this._font,
      this.id,
      this.codePoints,
      this.features,
      this.codePoint,
    );
  }
}
