# ADR-001 · Electron and process boundaries

[Index](../README.en.md) · [Español](../001-electron.md)

**Adopted in Tomori 1.0.0 · Retrospective record**

## Context

The editor needs thumbnails, Windows dialogs and local folders. A view that displays images does not need unrestricted Node.js access.

## Decision

Run the UI in an isolated renderer. The preload script exposes specific operations through `window.api`. The main process checks the window, frame and URL before handling IPC requests.

## Consequences

The editor can evolve without duplicating file access. A new operation may require changes to both bridge and handler. Sender checks do not replace argument validation. Long synchronous work can still stall the main process.

## What to check when making changes

Define a channel per operation, validate data in the main process and check that an unrelated view cannot invoke it.

## Related code

- [`src/main/index.js`](../../../src/main/index.js)
- [`src/main/bridge.js`](../../../src/main/bridge.js)
- [`src/main/ipc.js`](../../../src/main/ipc.js)
- [`src/renderer/session.js`](../../../src/renderer/session.js)
