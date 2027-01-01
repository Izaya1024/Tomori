<h1 align="center"><img src="docs/brand/header-es.png" width="100%" alt="Tomori — Tus mangas, organizados en tomos."></h1>
<p align="center">Arma tomos CBZ y CBR para tu lector a partir de capítulos de Mihon.</p>
<p align="center">
  <a href="README.md">Español</a> · <a href="README.en.md">English</a> ·
  <a href="https://github.com/Izaya1024/Tomori/releases">Versiones</a> ·
  <a href="https://github.com/Izaya1024/Tomori/issues">Reportar un problema</a>
</p>

![Editor con 24 capítulos distribuidos en tres tomos](docs/screenshots/editor-es.png)

Tomori funciona en **Windows x64**. Procesa las imágenes en tu equipo y conserva las carpetas originales. Puedes trabajar con varias series y retomar la sesión donde la dejaste.

## Tu primer tomo

Si tienes la versión empaquetada, extrae la carpeta completa y abre `Tomori.exe`. Para CBZ ya tienes todo lo necesario. Para CBR necesitas WinRAR con `Rar.exe` en la ruta estándar de Archivos de programa.

1. Abre la carpeta de la serie con una subcarpeta por capítulo.
2. Elige cuántos capítulos tendrá cada tomo. Ajusta los límites o arrastra capítulos entre tomos. Haz doble clic en un capítulo para leer sus páginas.
3. Revisa los créditos agrupados por similitud. El análisis automático funciona sin referencias propias y conserva las páginas dudosas por defecto.
4. Elige una página o importa una portada. Revisa las copias repetidas antes de exportar.
5. Selecciona CBZ o CBR y elige un destino fuera de la serie. Comprueba el resumen y confirma la exportación.

<details>
<summary>Ver gestión de portadas y revisión de exportación</summary>

![Gestión de portadas](docs/screenshots/covers-es.png)

![Revisión de exportación](docs/screenshots/review-es.png)

</details>

## Dentro de un tomo

Tomori copia los JPEG y convierte WebP, PNG y otros formatos compatibles a JPEG sin redimensionarlos. Omite XML y `.nomedia`. La portada elegida abre el primer capítulo.

```text
Tomo 1.cbz
├── Capítulo 1/
│   ├── 0000.jpg
│   └── 0001.jpg
└── Capítulo 2/
    └── 0001.jpg
```

Pulsa **F1** para abrir la ayuda. En Preferencias → Almacenamiento puedes guardar la sesión junto a Tomori para llevarla en una unidad externa. Los respaldos contienen rutas personales sin cifrar.

[Guía completa](docs/guia.md) · [Historial de cambios](CHANGELOG.md)

## Desarrollo

Desde la raíz del proyecto en Windows con Node.js 26 y npm

```sh
npm ci
npm run check
npm start
```

Para probar CBR con WinRAR usa `npm run test:rar`. Para generar la carpeta completa en `dist/Tomori-win32-x64`, ejecuta `npm run package`.

## Licencia

[MIT](LICENSE) © 2026–2027 Izaya1024. Electron, Sharp, yazl, yauzl y Nunito conservan sus propias licencias. Consulta las atribuciones en la ayuda de Tomori.

## Distribución

En Windows x64, ejecuta `npm run release` para comprobar el proyecto y generar el ZIP y `SHA256SUMS.txt` en `dist/<versión>/`. Si la carpeta ya existe, el proceso se detiene. La publicación es manual. Consulta las [notas bilingües de la versión 1.0.0](docs/v1.0.0.md).
