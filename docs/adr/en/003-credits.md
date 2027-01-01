# ADR-003 · Credit detection by visual similarity

[Index](../README.en.md) · [Español](../003-creditos.md)

**Adopted in Tomori 1.0.0 · Retrospective record**

## Context

Credit pages may recur with small variations. Legitimate illustrations can recur too. A visual match alone is insufficient grounds for excluding a page.

## Decision

Compare thumbnails and combine similarity with contrast, orientation, chapter position and recurrence across chapters. Keep uncertain matches by default and offer grouped review. Handle user-supplied references separately.

## Consequences

The rules are inspectable and require no external models. They may miss unique credits or flag recurring illustrations. Watermarks are not retouched. Decisions apply to entire pages.

## What to check when making changes

Test the same template across two and three chapters, a repeated portrait illustration and a previously protected page. Evaluate false positives before changing thresholds.

## Related code

- [`src/services/credits.js`](../../../src/services/credits.js)
- [`src/services/duplicates.js`](../../../src/services/duplicates.js)
- [`src/renderer/review.js`](../../../src/renderer/review.js)
- [`tests/credits.test.js`](../../../tests/credits.test.js)
