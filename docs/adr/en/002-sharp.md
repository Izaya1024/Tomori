# ADR-002 · Local conversion with Sharp

[Index](../README.en.md) · [Español](../002-sharp.md)

**Adopted in Tomori 1.0.0 · Retrospective record**

## Context

An e-reader may reject WebP data even when the file has a JPG extension. Re-encoding an existing JPEG adds another generation of lossy compression.

## Decision

Select candidates by extension and inspect the actual format with Sharp. For JPEG, test decoding and copy the bytes. Otherwise flatten transparency onto white and encode as JPEG without resizing the page.

## Consequences

Processing works offline. Analysis thumbnails are generated separately. Conversion can lose information, takes only the first image of an animation and requires shipping platform-specific Sharp binaries.

## What to check when making changes

Compare dimensions and decoded format. For JPEG input, also compare the copied bytes. Test the packaged executable on the target platform.

## Related code

- [`src/services/core.js`](../../../src/services/core.js)
- [`src/services/preflight.js`](../../../src/services/preflight.js)
- [`src/services/verify.js`](../../../src/services/verify.js)
- [`tests/export.test.js`](../../../tests/export.test.js)
