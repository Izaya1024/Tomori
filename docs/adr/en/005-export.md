# ADR-005 · ZIP for CBZ and WinRAR for CBR

[Index](../README.en.md) · [Español](../005-exportacion.md)

**Adopted in Tomori 1.0.0 · Retrospective record**

## Context

Readers expect a valid archive with ordered pages. The selected cover must appear first and each chapter must retain its folder. A failed volume should not invalidate earlier volumes.

## Decision

Stage each volume in a temporary directory at the destination. Write CBZ with yazl and read it with yauzl. For CBR, invoke `Rar.exe` with an ordered list. Verify the result before moving it into place.

## Consequences

CBZ needs no separately installed archiver. CBR depends on WinRAR. Full verification costs extra reads and staging requires additional disk space. Recovery works per volume, without an atomic transaction across the batch.

## What to check when making changes

Check entry order, an external cover, a damaged archive and cancellation during the second volume. Confirm that the first volume remains available and retries skip completed volumes.

## Related code

- [`src/services/core.js`](../../../src/services/core.js)
- [`src/services/verify.js`](../../../src/services/verify.js)
- [`src/services/output.js`](../../../src/services/output.js)
- [`src/renderer/export.js`](../../../src/renderer/export.js)
- [`tests/export.test.js`](../../../tests/export.test.js)
- [`tests/recovery.test.js`](../../../tests/recovery.test.js)
