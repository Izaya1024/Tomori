<h1 align="center"><img src="docs/brand/header-en.png" width="100%" alt="Tomori — Your manga, organized into volumes."></h1>
<p align="center">Turn Mihon chapters into CBZ and CBR volumes for your e-reader.</p>
<p align="center">
  <a href="README.md">Español</a> · <a href="README.en.md">English</a> ·
  <a href="https://github.com/Izaya1024/Tomori/releases">Releases</a> ·
  <a href="https://github.com/Izaya1024/Tomori/issues">Report an issue</a>
</p>

![Editor showing 24 chapters grouped into three volumes](docs/screenshots/editor-en.png)

Tomori runs on **Windows x64**. It processes images locally and leaves the source folders intact. Work on multiple series and pick up where you left off.

## Your first volume

If you have the packaged build, extract the entire folder and open `Tomori.exe`. CBZ works out of the box. CBR requires WinRAR with `Rar.exe` in its default Program Files location.

1. Open a series folder containing one subfolder per chapter.
2. Set the number of chapters per volume. Adjust boundaries or drag chapters between volumes. Double-click a chapter to preview its pages.
3. Review similar credit pages together. Automatic detection works without reference images and keeps uncertain matches by default.
4. Pick a page or import a cover. Review duplicates before exporting.
5. Choose CBZ or CBR and a destination outside the series folder. Review the summary and confirm the export.

<details>
<summary>See cover management and export review</summary>

![Cover management](docs/screenshots/covers-en.png)

![Export review](docs/screenshots/review-en.png)

</details>

## Inside a volume

Tomori copies JPEG files and converts WebP, PNG and other supported images to JPEG without resizing them. It skips XML and `.nomedia`. The selected cover comes first in the first chapter.

```text
Volume 1.cbz
├── Chapter 1/
│   ├── 0000.jpg
│   └── 0001.jpg
└── Chapter 2/
    └── 0001.jpg
```

Press **F1** for help. In the storage preferences, save the session alongside Tomori to carry it on an external drive. Backups contain unencrypted personal paths.

[User guide (Spanish)](docs/guia.md) · [Changelog (Spanish)](CHANGELOG.md)

## Development

From the project root on Windows with Node.js 26 and npm

```sh
npm ci
npm run check
npm start
```

To test CBR with WinRAR, run `npm run test:rar`. To build the complete application in `dist/Tomori-win32-x64`, run `npm run package`.

## License

[MIT](LICENSE) © 2026–2027 Izaya1024. Electron, Sharp, yazl, yauzl and Nunito retain their own licenses. See the acknowledgements in Tomori’s help panel.

## Distribution

On Windows x64, run `npm run release` to check the project and generate the ZIP and `SHA256SUMS.txt` in `dist/<version>/`. The command stops if the folder already exists. Publishing is manual. See the [bilingual release notes for 1.0.0](docs/v1.0.0.md).
