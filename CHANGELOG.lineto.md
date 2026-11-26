# @lineto/fontkit changelog

Lineto's fork of [foliojs/fontkit](https://github.com/foliojs/fontkit), published
to the lineto npm registry on git.lineto.com. Versions are
`<upstream-base>-lineto.<n>`: the `<upstream-base>` is the upstream release this
build is based on, and `-lineto.<n>` is our own counter on top of it
(collision-proof with upstream's own releases).

## 3.1.1-lineto.2

- Compared with native HarfBuzz across the whole Lineto library: of 3,881 fonts,
  17 still differ in our test texts, by rounding, a HarfBuzz fault or CFF
  subroutines nested too deep
- Same upstream base as 3.1.1-lineto.1, with fixes to shaping, mark positioning,
  variable fonts and the CFF, WOFF2, COLR, `kern` and `name` tables. All are listed
  under "Unreleased" in CHANGELOG.md
- Includes the open upstream PRs by others #436, #456 (replaces our #473), #463,
  #469, #471 and #472, and ours #423, #448, #474 to #478 and #480 to #483. The rest
  has no upstream PR yet
- Changed for callers: COLR layers in the foreground color have `color: null`,
  `glyphsForString()` returns a glyph for variation selectors that the font has no
  sequence for, and inserted dotted circles have no code points

## 3.1.1-lineto.1

- Rebuilt on the current foliojs/fontkit master (unreleased after **3.1.1**), which
  now includes the 3.1.0 limits on CFF subroutine and lookup nesting and on cmap
  ranges, gvar deltas rounded once all regions are added (#462) and applied to
  empty glyphs (#461), symbol cmaps, variable kerning in GPOS PairSets (#458), CID
  CFF fonts with FDSelect first, transformed WOFF2 metrics (#467), unknown name
  platforms (#468) and composite COLR layers (#470)
- Lineto patches from the open upstream PRs #423 and #448, as in 3.0.0-lineto.2,
  plus #473 (mirror brackets and other mirrored characters in RTL text) and #474
  (apply abvm and blwm in the default shaper like HarfBuzz)

## 3.0.0-lineto.2

- Rebuilt on the current foliojs/fontkit master, which now includes the GPOS and
  MVAR variation delta rounding (#446, #449), the fix for a lookup listed twice in
  a feature, which doubled kerning (#447), CFF operator fixes (#450), VVAR vertical
  advances (#453) and quadratic extrema in bounding boxes (#454)
- Lineto patches from the open upstream PRs #423 (now also keeping the metrics of
  a composite whose metrics component is empty) and #448 (skip default ignorables
  when matching lookups, like HarfBuzz)

## 3.0.0-lineto.1

- Rebuilt on the current foliojs/fontkit master (unreleased after **3.0.0**), which
  now includes our fork-only patches (#416, #417, #418, #419, #420, #422), so these
  are no longer Lineto patches
- Also includes the gvar fix for point numbers stored as words (#443)
- Breaking: ESM only, and `getGlyph(id)` without code points always returns a glyph
  without any, even after earlier requests with code points (#445)
- Lineto patch from the open upstream PR #423 (varied composite metrics from the
  component that uses its metrics)

## 2.0.4-lineto.7

- Rebuilt on the current foliojs/fontkit master (unreleased after **2.0.4**), which
  now includes all our upstream PRs (#294, #324, #338, #370, #371, #372, #373,
  #381, #405, #406, #407, #410, #411), so these are no longer Lineto patches
- Upstream's own changes: an ESM-only Node build, `core` and `formats/*` exports,
  and fflate instead of tiny-inflate
- Fork-only patches: MVAR, STAT, useTypoMetrics, vhea/maxp/post versions, empty
  glyph coordinates, FeatureVariations boundary drift, GlyphInfos on the GlyphRun,
  font metrics cached per variation

## 2.0.4-lineto.6

- Resolve mark attachments after zeroing mark advances, so stacked marks and Hebrew
  vowels are placed as in HarfBuzz (#407)

## 2.0.4-lineto.5

- Keep glyph caches per variation, so a variation no longer returns the parent's
  ligature and composed glyphs (#377)
- Cache font metrics per variation, so MVAR applies to variations of a font whose
  metrics were read

## 2.0.4-lineto.4

- Keep default ignorables that GSUB substituted, e.g. a soft hyphen's `case` form
  (#406)

## 2.0.4-lineto.3

- Rebuilt on the current foliojs/fontkit master (unreleased after **2.0.4**), which
  includes the Thai and Hebrew shapers, NFC composition, lookup continuation and
  the null anchor fix, so these are no longer Lineto patches
- Lineto patches from the open upstream PRs as of today: #294 (requested features
  apply globally), #324, #338, #370, #371, #372, #373, #377, #381, #405 (combining
  marks reordered like HarfBuzz)
- Fork-only patches: MVAR, STAT, useTypoMetrics, vhea/maxp/post versions, empty
  glyph coordinates, FeatureVariations boundary drift, GlyphInfos on the GlyphRun

## 2.0.4-lineto.2

- Compose canonical decompositions (NFC) in the default shaper
- Evaluate FeatureVariations at the default location

## 2.0.4-lineto.1

- Initial publish as `@lineto/fontkit`, based on foliojs/fontkit **2.0.4** plus
  the Lineto patches on the `lineto` branch.
