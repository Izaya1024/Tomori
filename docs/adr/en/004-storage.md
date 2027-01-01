# ADR-004 · Local profiles and portable storage

[Index](../README.en.md) · [Español](../004-almacenamiento.md)

**Adopted in Tomori 1.0.0 · Retrospective record**

## Context

An app launched from an extracted ZIP may live in a read-only folder. Someone carrying it on an external drive may also want to take their session with them.

## Decision

Default to Electron’s local user profile. With `portable.ini`, use `Datos` beside the executable. During migration, validate the destination, back up the relevant profiles and change the marker last.

## Consequences

Paths on the same drive can be relative. Rearranging folders can break them. Backups contain unencrypted paths and exclude the images. Switching profiles requires a restart.

## What to check when making changes

Simulate a destination with existing data, a failed write and a read-only drive. Verify the source survives and paths resolve from the new location.

## Related code

- [`src/main/data.js`](../../../src/main/data.js)
- [`src/services/storage-mode.js`](../../../src/services/storage-mode.js)
- [`src/services/profile.js`](../../../src/services/profile.js)
- [`src/services/backup.js`](../../../src/services/backup.js)
- [`tests/profile.test.js`](../../../tests/profile.test.js)
