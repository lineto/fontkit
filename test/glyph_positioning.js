import * as fontkit from 'fontkit';
import assert from 'assert';

describe('glyph positioning', function () {
  describe('basic positioning', function () {
    let font = fontkit.openSync(
      new URL('data/SourceSansPro/SourceSansPro-Regular.otf', import.meta.url),
    );

    it('should get a glyph width', () =>
      assert.equal(font.getGlyph(5).advanceWidth, 615));
  });

  describe('opentype positioning', function () {
    let font = fontkit.openSync(
      new URL('data/SourceSansPro/SourceSansPro-Regular.otf', import.meta.url),
    );

    it('should apply opentype GPOS features', function () {
      let { positions } = font.layout('Twitter');
      return assert.deepEqual(
        positions.map((p) => p.xAdvance),
        [502, 718, 246, 318, 324, 496, 347],
      );
    });

    it('should apply variation kerning for glyph pairs and class pairs', function () {
      let variableFont = fontkit.openSync(
        new URL('data/Mada/Mada-VF.ttf', import.meta.url),
      );
      // Mada uses a PairSet for A* and a class pair for AV. Advances from hb-shape.
      for (let [wght, advances] of [
        [100, [426, 395, 515, 491]],
        [520, [462, 431, 538, 529]],
        [1000, [504, 472, 564, 572]],
      ]) {
        let run = variableFont.getVariation({ wght }).layout('A*AV');
        assert.deepEqual(
          run.positions.map((p) => p.xAdvance),
          advances,
        );
      }
    });

    describe('pair positioning and the next glyph', function () {
      let pairFont = fontkit.openSync(
        new URL('data/pair-pos-next-glyph.ttf', import.meta.url),
      );
      let only = (feature) => ({
        calt: false,
        case: false,
        ss01: false,
        ss02: false,
        [feature]: true,
      });
      let origins = (text, feature) => {
        let run = pairFont.layout(text, only(feature), 'DFLT', null, 'ltr');
        let x = 0;
        let y = 0;
        return run.positions.map((p) => {
          let origin = [x + p.xOffset, y + p.yOffset];
          x += p.xAdvance;
          y += p.yAdvance;
          return origin;
        });
      };

      it('should continue after the second glyph when it is adjusted too', function () {
        // PairPos format 1: a a moves the first glyph left and the second down.
        assert.deepEqual(origins('aaaa', 'calt'), [
          [-100, 0],
          [600, -100],
          [1100, 0],
          [1800, -100],
        ]);
        // PairPos format 2, the same adjustment by class.
        assert.deepEqual(origins('abab', 'case'), [
          [-50, 0],
          [600, -50],
          [1150, 0],
          [1800, -50],
        ]);
      });

      it('should process the second glyph next when it is not adjusted', function () {
        assert.deepEqual(origins('aaaa', 'ss01'), [
          [0, 0],
          [500, 0],
          [1000, 0],
          [1500, 0],
        ]);
        assert.deepEqual(origins('abab', 'ss02'), [
          [-50, 0],
          [550, 0],
          [1150, 0],
          [1800, 0],
        ]);
      });
    });

    it('should round mark offsets once at variable instances', function () {
      let anchorFont = fontkit.openSync(
        new URL('data/anchor-variations.ttf', import.meta.url),
      );
      // At wght 460, the base anchor is 0.6 higher and the mark anchor 0.2,
      // which only round to the same offset as a whole. Offsets from hb-shape.
      let { positions } = anchorFont
        .getVariation({ wght: 460 })
        .layout('a\u0301');
      assert.deepEqual(
        positions.map((p) => [p.xOffset, p.yOffset]),
        [
          [0, 0],
          [-250, 500],
        ],
      );
    });

    it('should not read hinting device tables as variation indexes', function () {
      let deviceFont = fontkit.openSync(
        new URL('data/device-hinting.ttf', import.meta.url),
      );
      // The hinting device of the kerning pair has the same numbers as an
      // index of the variation store with a delta of 50. Advances from hb-shape.
      let { positions } = deviceFont.getVariation({ wght: 700 }).layout('ab');
      assert.deepEqual(
        positions.map((p) => p.xAdvance),
        [490, 500],
      );
    });

    it('should ignore duplicate features', function () {
      let { positions } = font.layout('Twitter', ['kern', 'kern']);
      return assert.deepEqual(
        positions.map((p) => p.xAdvance),
        [502, 718, 246, 318, 324, 496, 347],
      );
    });

    it('should raise the next glyph of a left-to-right cursive attachment', function () {
      let cursiveFont = fontkit.openSync(
        new URL('data/cursive-ltr.ttf', import.meta.url),
      );
      // Without the RightToLeft flag, the second glyph hangs off the first,
      // so it moves by the exit minus the entry y. Offsets from hb-shape.
      let { positions } = cursiveFont.layout('ab');
      assert.deepEqual(
        positions.map((p) => [p.xAdvance, p.xOffset, p.yOffset]),
        [
          [500, 0, 0],
          [500, 0, 150],
        ],
      );
    });
  });

  describe('AAT features', function () {
    let font = fontkit.openSync(
      new URL('data/Play/Play-Regular.ttf', import.meta.url),
    );

    it('should apply kerning by default', function () {
      let { positions } = font.layout('Twitter');
      return assert.deepEqual(
        positions.map((p) => p.xAdvance),
        [535, 792, 246, 372, 402, 535, 351],
      );
    });

    it('should apply the other kern subtables to glyphs past a format 3 subtable', function () {
      // kern-format3-range.ttf has a format 0 subtable that kerns A V by -100,
      // and a format 3 subtable for the first two glyphs only:
      let kernFont = fontkit.openSync(
        new URL('data/kern-format3-range.ttf', import.meta.url),
      );
      let { positions } = kernFont.layout('AV');
      return assert.deepEqual(
        positions.map((p) => p.xAdvance),
        [500, 600],
      );
    });

    it('should apply the kern table across marks and default ignorables', function () {
      // kern-skipped-glyphs.ttf kerns A V by -100 in its kern table:
      let kernFont = fontkit.openSync(
        new URL('data/kern-skipped-glyphs.ttf', import.meta.url),
      );
      for (let text of ['A\u200cV', 'A\u0301V', 'A\u200c\u0301V']) {
        let advances = kernFont.layout(text).positions.map((p) => p.xAdvance);
        assert.deepEqual([advances[0], advances.at(-1)], [500, 600]);
      }
    });
  });

  describe('fallback mark positioning', function () {
    // A subset of Noticia Text Italic, which has no GPOS table
    let font = fontkit.openSync(
      new URL(
        'data/FontkitMarkFallbackTest/FontkitMarkFallbackTest-Italic.ttf',
        import.meta.url,
      ),
    );

    // Expected values from hb-shape: [glyph id, xAdvance, xOffset, yOffset]
    let layout = (text) => {
      let { glyphs, positions } = font.layout(text);
      return glyphs.map((glyph, i) => {
        let { xAdvance, xOffset, yOffset } = positions[i];
        return [glyph.id, xAdvance, xOffset, yOffset];
      });
    };

    it('should stack marks of the same class above the base', () =>
      assert.deepEqual(layout('x́̈'), [
        [5, 1019, 0, 0],
        [6, 0, -75, -15],
        [16, 0, -59, 478],
      ]));

    it('should position marks below and above the base', () =>
      assert.deepEqual(layout('q̣̇'), [
        [3, 1099, 0, 0],
        [19, 0, -200, -375],
        [18, 0, -200, -53],
      ]));

    it('should never shift marks below the base up', () =>
      assert.deepEqual(layout('ḇ̃'), [
        [1, 1117, 0, 0],
        [20, 0, -51, 0],
        [12, 0, 8, 422],
      ]));

    it('should position attached marks without a gap', () =>
      assert.deepEqual(layout('á̧'), [
        [2, 1158, 0, 0],
        [25, 0, -161, -59],
        [6, 0, -144, -15],
      ]));

    it('should right align attached marks above right', () =>
      assert.deepEqual(layout('y̛'), [
        [4, 1204, 0, 0],
        [9, 0, 194, 249],
      ]));
  });
});
