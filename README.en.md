<h1 align="center"><img src="docs/brand/header-en.png" width="100%" alt="Tomori — Your manga, organized into volumes."></h1>

<p align="center">
  <a href="README.md" lang="es">Español</a> · <strong>English</strong>
</p>
<p align="center">
  <a href="https://github.com/Izaya1024/Tomori/actions/workflows/validacion.yml"><img src="https://img.shields.io/github/actions/workflow/status/Izaya1024/Tomori/validacion.yml?branch=main&amp;style=flat&amp;labelColor=1F1E39&amp;label=validation" alt="Validation on main"></a>
  <a href="https://github.com/Izaya1024/Tomori/actions/workflows/codeql.yml"><img src="https://img.shields.io/github/actions/workflow/status/Izaya1024/Tomori/codeql.yml?branch=main&amp;style=flat&amp;labelColor=1F1E39&amp;label=CodeQL" alt="CodeQL on main"></a>
</p>
<p align="center">
  <a href="https://github.com/Izaya1024/Tomori/releases/latest"><img src="https://img.shields.io/github/v/release/Izaya1024/Tomori?style=flat&amp;labelColor=1F1E39&amp;color=F56B48&amp;label=release" alt="Latest release"></a>
  <a href="https://github.com/Izaya1024/Tomori/releases/latest"><img src="https://img.shields.io/badge/Windows-Windows%20x64-5C3E71?style=flat&amp;labelColor=1F1E39&amp;color=5C3E71&amp;label=platform" alt="Windows x64"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Izaya1024/Tomori?style=flat&amp;labelColor=1F1E39&amp;color=3C335E&amp;label=license" alt="MIT license"></a>
  <a href="https://github.com/Izaya1024/Tomori/releases"><img src="https://img.shields.io/github/downloads/Izaya1024/Tomori/total?style=flat&amp;labelColor=1F1E39&amp;color=FFB570&amp;label=downloads" alt="Asset downloads across all releases"></a>
</p>

<p align="center">Build CBZ and CBR volumes from Mihon or any source that uses a similar folder layout.</p>
<p align="center">
  <a href="https://github.com/Izaya1024/Tomori/releases/latest"><img src="docs/brand/download-en.svg" width="256" alt="Download Tomori for Windows x64"></a><br>
  Windows x64 · Portable build
</p>
<p align="center">
  <a href="docs/guia.md">User guide (Spanish)</a> ·
  <a href="CHANGELOG.md">Changelog (Spanish)</a> ·
  <a href="https://github.com/Izaya1024/Tomori/issues/new?template=03-bug.yml">Report a bug</a> ·
  <a href="https://github.com/Izaya1024/Tomori/issues/new?template=04-feature.yml">Request a feature</a>
</p>

## Why Tomori exists

Getting chapters from Mihon onto my Nabuk Aurora meant converting WebP images, running several cleanup scripts and packing each volume by hand. I built Tomori to bring those steps into one window and see exactly which pages would end up on my e-reader.

![The editor groups 24 chapters of El último tren de verano into three eight-chapter volumes.](docs/screenshots/editor-en.png)

## What you can do

| Task | In Tomori |
| --- | --- |
| Organize volumes | Group chapters by count, adjust boundaries or drag chapters between volumes. You can also export individual chapters or the whole series. |
| Preview pages | Double-click a chapter to read through its pages and pick one as a cover. |
| Review credits | Automatic detection groups likely credit pages by similarity. Uncertain matches stay in the manga by default. You can add your own references. |
| Manage covers and duplicates | Import a single cover or a folder of covers. Review identical copies separately from similar images. |
| Work across series | Open multiple series, export a selection and resume your session later. |
| Verify your output | Check warnings, page counts and estimated space before exporting. Tomori verifies the resulting archives. |
| Customize your setup | Choose English or Spanish, set file naming patterns and store preferences locally or alongside the app. |

<details>
<summary><strong>See the workflow in five screenshots</strong></summary>

**Select the series to export.**

![Select the series to export.](docs/screenshots/series-en.png)

**Browse a chapter before deciding which pages to keep.**

![Browse a chapter before deciding which pages to keep.](docs/screenshots/preview-en.png)

**Review matching credit pages as a group or one at a time.**

![Review matching credit pages as a group or one at a time.](docs/screenshots/credits-en.png)

**Pick a cover for each volume or import a whole folder.**

![Pick a cover for each volume or import a whole folder.](docs/screenshots/covers-en.png)

**Check estimated sizes and warnings before confirming.**

![Check estimated sizes and warnings before confirming.](docs/screenshots/review-en.png)

</details>

<img src="docs/brand/rail.svg" width="100%" alt="">

## Your first volume

**Using another source?** Open the series folder. Give each chapter its own numbered folder, such as `001`, `Chapter 2 - Departure` or `Ch. 2.5`. Place page images directly inside, in reading order (`001.webp`, `002.jpg`). Extract archives first. Tomori needs neither Mihon nor its metadata.

You'll need **Windows x64**. Tomori has been tested on Windows 11. Windows 10 compatibility is still unconfirmed. CBZ works out of the box. CBR also requires WinRAR with `Rar.exe` in its default Program Files location.

1. Download the Windows ZIP from the [latest release](https://github.com/Izaya1024/Tomori/releases/latest), for example `Tomori-1.0.0-Windows-x64.zip`. Extract the entire folder and open `Tomori.exe`.
2. Open a series folder containing one subfolder per chapter.
3. Set the number of chapters per volume and adjust the boundaries. For example, to end the first volume after chapter 7, set **To** to 7.
4. Review credits, duplicates and covers. A recurring illustration can look like a credit page.
5. Choose CBZ or CBR, select a destination outside the series folder and confirm the summary. Press **F1** for help.

> The executable is unsigned. Windows may display a warning when you open it. You can compare the ZIP's SHA-256 digest with `SHA256SUMS.txt` from the same release.

### Images and folders

Tomori copies existing JPEGs and converts supported **WebP, PNG, GIF, TIFF and AVIF** images to JPEG at their original resolution. For animations or multi-page files, it uses the first frame or page. XML and `.nomedia` stay out of the export. You can also save the JPEG folders alongside your volumes.

<details>
<summary><strong>Compare an input folder with the exported CBZ</strong></summary>

This example uses an external cover. Tomori places it first in the first chapter as `0000.jpg`. If you choose a page from the volume, Tomori moves it to the front of the exported copy.

**Before**

```text
El último tren de verano/
├── Chapter 1 - The platform/
│   ├── 001.webp
│   ├── 002.webp
│   ├── ComicInfo.xml
│   └── .nomedia
└── Chapter 2 - Departure/
    ├── 001.png
    └── 002.jpg
```

**After**

```text
Volume 1.cbz
├── Chapter 1/
│   ├── 0000.jpg
│   ├── 0001.jpg
│   └── 0002.jpg
└── Chapter 2/
    ├── 0001.jpg
    └── 0002.jpg
```

</details>

## Privacy

Tomori processes images locally, works offline without an account and leaves your originals intact. Settings backups contain unencrypted personal paths. Keep them out of public issue reports.

<img src="docs/brand/rail.svg" width="100%" alt="">

## Technology

| Technology | Role |
| --- | --- |
| Electron | Desktop windows and IPC between the renderer and the main process. |
| JavaScript and Node.js | Chapter organization, file access and session persistence. |
| HTML and CSS | Volume editor, page viewer and review dialogs. |
| Sharp | Image decoding, thumbnail generation and JPEG conversion. |
| yazl and yauzl | Writing and verifying the ZIP archives used for CBZ. |
| WinRAR | Creating and testing CBR archives with `Rar.exe`. |
| ESLint, Prettier and `node:test` | Static analysis, formatting checks and automated tests. |

### Architecture

`src/main` manages windows and handles requests from `src/renderer` through the IPC bridge. Modules in `src/services` analyze images, verify archives and store data. Shared rules live in `src/shared` and translations in `src/locales`.

[System architecture](docs/architecture.md) · [Architecture decisions](docs/adr/README.en.md)

<details>
<summary><strong>Development, testing and packaging</strong></summary>

From the project root on Windows x64 with Node.js 26 and npm, install dependencies and start Tomori.

```sh
npm ci
npm start
```

| Command | Purpose |
| --- | --- |
| `npm run check` | Run tests and check code, formatting and documentation. |
| `npm run check:package` | Verify the packaged app and launch it after `npm run package`. |
| `npm run test:rar` | Include CBR tests with WinRAR installed. |
| `npm run package` | Build the app in `dist/Tomori-win32-x64`. |
| `npm run release` | Check the project and generate the ZIP and `SHA256SUMS.txt` in `dist/<version>/`. |

Packaging a release stops if the version folder already exists. Publishing to GitHub is manual.

[Version 1.0.0 validation report (Spanish)](docs/validacion-1.0.0.md) · [Release notes](docs/v1.0.0.md)

</details>

## Contributing

Check [existing issues](https://github.com/Izaya1024/Tomori/issues?q=is%3Aissue) before posting. Reports are public. Use fictional examples and remove names, personal paths and private information from screenshots.

- [Report a bug](https://github.com/Izaya1024/Tomori/issues/new?template=03-bug.yml). Include your Tomori version, what happened and how to reproduce it.
- [Request a feature](https://github.com/Izaya1024/Tomori/issues/new?template=04-feature.yml). Explain what problem it would solve. Documentation suggestions are welcome too.
- [Report a vulnerability privately](https://github.com/Izaya1024/Tomori/security/advisories/new). Keep security details out of public issues.

## License

[MIT](LICENSE) © 2026–2027 [Izaya1024](https://github.com/Izaya1024). See Tomori’s help panel for third-party licenses. [Nunito · SIL OFL 1.1](docs/brand/LICENSE-Nunito.txt)

<img src="docs/brand/sunset.svg" width="100%" alt="">
