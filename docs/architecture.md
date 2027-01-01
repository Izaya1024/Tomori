# <img src="brand/architecture-en.svg" alt="Tomori · System architecture" width="100%">

[README](../README.en.md) · [Español](arquitectura.md) · [English](architecture.md) · [ADR](adr/README.en.md)

This document follows a chapter from a local folder to an e-reader in Tomori 1.0.0. The first two diagrams adapt C4 context and container views to a desktop app. The remaining views describe modules and behavior.

**Quick links:** [Input](#1) · [Processes](#2) · [Code](#3) · [Editing](#4) · [Images](#5) · [Export](#6) · [Profile](#7) · [Recovery](#8) · [Tests and limits](#9)

<a name="1"></a>
## 1. System context and input layout

Tomori started as a way to prepare Mihon downloads for a Nabuk Aurora. Its input is a local directory tree. Another app or a person can create the folders. Tomori does not query an account, a Mihon database or a publisher catalog.

```mermaid
flowchart TB
  M["Mihon"] --> F["Chapter folders"]
  O["Other source or manual collection"] --> F
  F --> T["Tomori"]
  U["Editor"] -->|Decisions| T
  T --> Z["CBZ"]
  T --> W["WinRAR"] --> R["CBR"]
  Z -->|Manual transfer| L["E-reader"]
  R -->|Manual transfer| L
  class T core
  class F,Z,R file
  class M,O,U,L,W ui
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

```text
Library/
└── My series/
    ├── 001/
    │   ├── 001.jpg
    │   └── 002.webp
    ├── Chapter 2 - Departure/
    │   └── 001.png
    └── Capítulo 2,5/
        └── 001.jpg
```

1. When opening a series, [discover](../src/services/collection.js) resolves its real path and avoids processing the same directory twice. If the selection has no valid chapters, it tries its immediate subfolders as series once. This also accepts the library shown above.
2. [scan](../src/services/core.js) recognizes markers such as `Capítulo`, `Cap.`, `Chapter` and `Ch.`, leading numbers and numbers after `#`. It strips leading zeros and normalizes decimal commas. The example yields `1`, `2` and `2.5`. Folders named `001` and `Chapter 1` cause a duplicate number error.
3. Only direct image files within a chapter count. Numeric filename sorting puts `2.jpg` before `10.jpg`. XML, `.nomedia` and unnumbered folders are skipped. Numbered folders without images are recorded for review. Extract archives before importing.

<a name="2"></a>
## 2. Processes, IPC and security

The renderer holds editing decisions. The main process coordinates disk access and external processes. The preload bridge runs in an isolated context within the renderer process.

```mermaid
flowchart TB
  subgraph R["Renderer process"]
    A["UI · HTML and JavaScript"] <--> B["Isolated preload · window.api"]
  end
  B <-->|IPC| C
  subgraph P["Main process"]
    C["Sender check · ipc.js"] --> D["Handlers"]
    D --> E["Image and archive services"]
    D --> G["Profile and backups"]
  end
  E --> H["Local disk"]
  G --> H
  E -->|CBR| I["Rar.exe"]
  class A ui
  class B,C accent
  class D,E,G core
  class H,I file
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

- [main/index.js](../src/main/index.js) enables `contextIsolation` and `sandbox`, disables `nodeIntegration` and blocks window navigation and popups. The [content policy](../src/renderer/index.html) restricts where UI resources can load from.
- [bridge.js](../src/main/bridge.js) exposes specific methods through `window.api`. For example, `api.scan(paths)` returns a promise with series and errors. The `analysis` and `progress` events carry updates in the opposite direction.
- [ipc.js](../src/main/ipc.js) checks the expected window, main frame and local entry URL. Code receiving paths and names remains responsible for validating them. [ADR-001](adr/en/001-electron.md)

<a name="3"></a>
## 3. Code map

Arrows show which modules use a capability. Services are Node.js modules called from the main process. The UI queue determines which series to process next.

```mermaid
flowchart TB
  U["renderer"] --> A["Session and editing"]
  U --> B["Review and queue"]
  A --> C["shared"]
  B --> C
  C --> D["Volume and cover rules"]
  C --> E["i18n.js"] --> F["locales"]
  B -->|window.api| G["main"]
  G --> C
  G --> H["services"]
  H --> I["Page analysis"]
  H --> J["Export and verification"]
  H --> K["Storage"]
  class U,A,B ui
  class C,G,H core
  class D,E,F,I,J,K file
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

| Question | Entry point | Responsibility |
| --- | --- | --- |
| What gets restored? | [session.js](../src/renderer/session.js) · [storage.js](../src/services/storage.js) | Rescan the series and reconcile saved choices. |
| Who edits a volume? | [editor.js](../src/renderer/editor.js) · [volumes.js](../src/shared/volumes.js) | Manage selections, ranges and assignments. |
| What gets excluded? | [review.js](../src/renderer/review.js) · [covers.js](../src/renderer/covers.js) · [cover-plan.js](../src/shared/cover-plan.js) | Combine credit and cover decisions per volume. |
| Where is the batch handled? | [queue.js](../src/renderer/queue.js) · [export.js](../src/renderer/export.js) | Inspect each series, estimate space and coordinate retries. |
| Who writes the archive? | [core.js](../src/services/core.js) · [verify.js](../src/services/verify.js) · [output.js](../src/services/output.js) | Stage, verify and publish one volume at a time. |
| How are names translated? | [i18n.js](../src/shared/i18n.js) · [preferences.js](../src/shared/preferences.js) · [locales](../src/locales) | Separate the UI language from default output names. |

<a name="4"></a>
## 4. From folders to an editing plan

```mermaid
flowchart TB
  A["Open folder"] --> B{"Valid chapters?"}
  B -->|No| C["Check layout and numbering"] --> A
  B -->|Yes| D["Sort pages and chapters"]
  D --> E["Prepare volumes"]
  E -->|Analysis enabled| F["Compare thumbnails"]
  E -->|Skip analysis| G
  F --> G["Edit volumes and review exclusions"]
  G --> H{"Checks passed?"}
  H -->|No| G
  H -->|Yes| I["Stage JPEGs by chapter"]
  I --> J["Build and verify CBZ or CBR"]
  J --> K["Publish the verified volume"]
  class A,D,E,F,I,J core
  class C,G ui
  class B,H accent
  class K file
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

A series contains ordered chapters, each holding page paths. The session groups chapters into volumes with a title, optional cover and exclusion decisions. Moving a chapter changes its assignment in memory. The source file stays in place.

`Volumes.create` groups by count, creates one volume per chapter, combines a whole series or starts with an empty volume. `move` removes chapters from prior volumes and rebuilds the target in series order. `validate` rejects invalid titles, empty volumes and repeated chapters. The queue warns about unassigned chapters.

For example, ending the first volume at chapter 2 leaves chapter 2.5 available for the next one. An external cover adds `0000.jpg` to the first chapter. An internal cover moves to the front of the exported copy. If it was the only page of a different chapter, the builder also keeps it there to avoid an empty chapter.

<a name="5"></a>
## 5. Credits, duplicates and conversion

```mermaid
flowchart TB
  A["Source page"] --> B["RGB · 16 × 16"]
  B --> C["Credit groups · 12"]
  B --> D["Duplicate candidates · 8"]
  C --> E{"Saved decision?"}
  E -->|Yes| F["Apply decision"]
  E -->|No| G["Check frequency, position and contrast"]
  G --> H["Exclude, review or keep"]
  D --> I["File SHA-256"]
  I --> J["Per-volume candidates"]
  F --> K["Exclude credits from copy decisions"]
  H --> K
  J --> K
  K --> L["Apply cover rules and review"]
  class A,L file
  class B,C,D,I,J core
  class E accent
  class F,G,H,K ui
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

### Visual similarity

[credits.js](../src/services/credits.js) distributes thumbnail generation across four asynchronous tasks. Sharp flattens transparency onto white and produces 16 × 16 RGB pixels. The cache holds up to 6,000 descriptions keyed by path, file size and modification time.

Each image is compared with the first member of each group. A match fails if the absolute log of the aspect ratio quotient exceeds 0.1. The sum of absolute differences across 768 components must fit within `768 × tolerance`, using 12 for credits and 8 for duplicates. The first matching group wins, so input order can affect grouping.

When memory is enabled, a SHA-256 signature of thumbnail pixels retrieves saved decisions. Automatic exclusion of a new template requires landscape images with a contrast range above 100 within four pages of either end, across at least three distinct chapters. The rule skips the first page. Other matches may be flagged for review and kept by default. User references follow a separate comparison using a gradient fingerprint on a 9 × 8 grayscale image. [ADR-003](adr/en/003-credits.md)

![Grouped review of a fictional credit page](screenshots/credits-en.png)

### File identity and cover priority

[duplicates.js](../src/services/duplicates.js) hashes the file bytes of visual candidates with SHA-256. Candidate covers are portrait first pages with sufficient color and contrast. The plan operates per volume and excludes credits. Automatic cover cleanup keeps one representative per identical file content. An external cover can replace all repeated copies. Similar variants and interior duplicates require review.

For export, Sharp checks the actual format. Valid JPEGs are copied without recompression. Other supported images are encoded as JPEG on white without resizing. Animated or multi-page files contribute their first image. [ADR-002](adr/en/002-sharp.md)

<a name="6"></a>
## 6. Export and verification

[preflight.js](../src/services/preflight.js) checks page numbering gaps and image readability. It estimates size from JPEGs and up to four sample conversions per volume. A missing cover allows a fallback to the first page. An unreadable image raises an error. The queue budgets for previous volumes, staging, discarded pages and optional JPEG folders.

```mermaid
sequenceDiagram
  actor U as User
  participant R as UI
  participant M as Main via IPC
  participant S as Services
  participant F as Disk
  U->>R: Export selection
  R->>M: space
  M-->>R: Free space
  loop Per eligible series
    R->>M: preflight
    M->>S: Inspect images
    S-->>M: Estimates and issues
    M-->>R: Series summary
  end
  opt Issues or review requested
    R-->>U: Show review
    U->>R: Confirm valid series
  end
  loop Per confirmed series
    R->>M: build
    M->>S: core.build
    loop Per volume
      S->>F: Stage JPEGs and archive
      M-->>R: Progress
      rect rgba(245,107,72,0.15)
      S->>S: Verify
      end
      alt Verified
        S->>F: Move to destination
      else Error or cancellation
        S->>F: Clean up volume staging
        S-->>M: Return partial result and exit
      end
    end
    M-->>R: Completed volumes and optional error
  end
  R-->>U: Summary and retries
```

The UI requests one build per series. The service processes volumes in order. Both formats check entry names and order. Full verification adds the checks below and tests the format and decoding of staged JPEGs.

| Format | Creation | Full verification |
| --- | --- | --- |
| CBZ | `yazl` writes a ZIP without recompressing the JPEGs. | `yauzl` reads the entries. Computed CRC32 must match both the stored CRC and the staged JPEG. |
| CBR | `Rar.exe` receives an ordered list of relative paths. | The `lb` command lists entries and `t` runs the internal archive test. |

Integrity checks detect damage in the pipeline. Signing the application and testing a physical reader are separate concerns. [ADR-005](adr/en/005-export.md)

<a name="7"></a>
## 7. Profiles, privacy and backups

```mermaid
flowchart TB
  A{"Is portable.ini present?"}
  A -->|No| B["Local profile"]
  A -->|Yes| C{"Writable?"}
  C -->|Yes| D["Datos"]
  C -->|No| E["Choose local fallback or read-only mode"]
  B --> F["storage.js"]
  D --> F
  E --> F
  F --> G["Preferences, paths and window"]
  F --> H["Session and decisions"]
  F --> I["Profile snapshot"]
  I --> J["Manual or automatic ZIP"]
  J --> K["Validate and restore"]
  K --> F
  class A,C accent
  class B,D,G,H,J file
  class F,I,K core
  class E ui
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

[main/data.js](../src/main/data.js) selects a profile at startup. The ZIP runs without installation and defaults to a local profile. Portable mode stores same-drive paths relative to the Tomori folder. Paths on other drives stay absolute. If the startup write check fails, users can use the local profile for that run or open portable data read-only.

| Data | Storage | ZIP backup |
| --- | --- | --- |
| Preferences, window and paths | Active profile according to save settings | Yes, if saved |
| Session and cleanup decisions | Profile, depending on preferences | Yes, if saved |
| Originals and external covers | User-selected location | References only |
| Exported archives and discarded pages | Export destination | No |
| Cached thumbnails | Process memory | No |

[storage-mode.js](../src/services/storage-mode.js) backs up the source and lets users open an existing destination or migrate their profile. Existing data is backed up before replacement. The marker changes only after the destination is ready. [backup.js](../src/services/backup.js) limits uncompressed content to 64 MiB and keeps three automatic backups per profile. Manual backups are separate. ZIPs can expose unencrypted personal paths. [ADR-004](adr/en/004-storage.md)

<a name="8"></a>
## 8. Cancellation and recovery

This diagram models the observable states of one series. Behavior is split between the UI and services without a centralized state machine.

```mermaid
stateDiagram-v2
  state "Setup" as Ready
  state "Validation" as Check
  state "Review" as Review
  state "Building" as Build
  state "Verification" as Verify
  state "Local publication" as Save
  state "Interrupted" as Stop
  state "Completed" as Done
  [*] --> Ready
  Ready --> Check
  Check --> Review : Show summary
  Check --> Build : Skip review
  Review --> Ready : Go back or fix
  Review --> Build : Confirm
  Check --> Stop : Cancel
  Build --> Verify
  Build --> Stop : Error or cancel
  Verify --> Stop : Error or cancel
  Verify --> Save : Valid archive
  Save --> Stop : Error
  Save --> Build : Next volume
  Save --> Done : Last volume
  Stop --> Check : Retry pending volumes
  Stop --> [*]
  Done --> [*]
  classDef stage fill:#3C335E,color:#FFF0D8,stroke:#F56B48
  class Ready,Check,Review,Build,Verify,Save,Stop,Done stage
```

Cancellation triggers an `AbortController` in the main process. Operations check the signal at different times. An image conversion may finish before cancellation takes effect.

If volume 2 of 3 fails, the published first volume stays in place. The service attempts to remove staging files and returns the completed volumes. The summary offers to retry volumes 2 and 3. Preferences control whether other series continue. If a replacement fails, [output.js](../src/services/output.js) attempts to reverse moves and restore backed-up archives. A power failure or disconnected drive can prevent recovery.

<a name="9"></a>
## 9. Testing, distribution and limits

### Continuous integration

Both workflows run on pushes to `main`, pull requests targeting it and manual requests. Neither runs on a schedule or publishes a release.

- [Validation](../.github/workflows/validacion.yml) runs ESLint, Prettier and tests on Windows. After they pass, a separate job builds the x64 app and runs [package and startup checks](../scripts/check-package.js) with a temporary profile. In parallel, Linux checks [local links, images and issue forms](../scripts/check-docs.js).
- [CodeQL](../.github/workflows/codeql.yml) analyzes JavaScript with the extended security queries. The badge reports workflow status. See Code scanning for findings and Dependabot for dependency alerts.

### Local checks and distribution

- `npm run check` runs ESLint, Prettier in check mode and [Node.js tests](../tests) plus `npm run check:docs`. `npm run test:rar` includes CBR coverage and requires WinRAR.
- [package.js](../scripts/package.js) packages Electron for Windows x64. [release.js](../scripts/release.js) creates the ZIP and `SHA256SUMS.txt` in a version directory. The executable is unsigned and publishing is manual.

The [1.0.0 validation report (Spanish)](validacion-1.0.0.md) used a repeated 240 × 320 PNG in one CBZ volume per run. Timings include conversion and full verification without the Electron UI.

| Pages | 100 | 500 | 1,000 | 5,000 |
| --- | ---: | ---: | ---: | ---: |
| Seconds | 3.57 | 17.99 | 35.47 | 176.06 |

The benchmark measures export. Classifying distinct pages can compare each thumbnail with every earlier group, leading to quadratic cost. Synchronous main-process work and page resolution also affect responsiveness. Visual rules can produce false positives and negatives. Tomori does not infer original edition boundaries or download covers. Testing covered Windows 11 x64. Windows 10 and the physical Nabuk Aurora remain unverified.

[ Read the five architecture decisions ](adr/README.en.md)
