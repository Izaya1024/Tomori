<h1 align="center"><img src="docs/brand/header-es.png" width="100%" alt="Tomori — Tus mangas, organizados en tomos."></h1>

<p align="center">
  <strong>Español</strong> · <a href="README.en.md" lang="en">English</a>
</p>
<p align="center">
  <a href="https://github.com/Izaya1024/Tomori/actions/workflows/validacion.yml"><img src="https://img.shields.io/github/actions/workflow/status/Izaya1024/Tomori/validacion.yml?branch=main&amp;style=flat&amp;labelColor=1F1E39&amp;label=validaci%C3%B3n" alt="Validación en main"></a>
  <a href="https://github.com/Izaya1024/Tomori/actions/workflows/codeql.yml"><img src="https://img.shields.io/github/actions/workflow/status/Izaya1024/Tomori/codeql.yml?branch=main&amp;style=flat&amp;labelColor=1F1E39&amp;label=CodeQL" alt="CodeQL en main"></a>
</p>
<p align="center">
  <a href="https://github.com/Izaya1024/Tomori/releases/latest"><img src="https://img.shields.io/github/v/release/Izaya1024/Tomori?style=flat&amp;labelColor=1F1E39&amp;color=F56B48&amp;label=versi%C3%B3n" alt="Última versión"></a>
  <a href="https://github.com/Izaya1024/Tomori/releases/latest"><img src="https://img.shields.io/badge/Windows-Windows%20x64-5C3E71?style=flat&amp;labelColor=1F1E39&amp;color=5C3E71&amp;label=plataforma" alt="Windows x64"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Izaya1024/Tomori?style=flat&amp;labelColor=1F1E39&amp;color=3C335E&amp;label=licencia" alt="Licencia MIT"></a>
  <a href="https://github.com/Izaya1024/Tomori/releases"><img src="https://img.shields.io/github/downloads/Izaya1024/Tomori/total?style=flat&amp;labelColor=1F1E39&amp;color=FFB570&amp;label=descargas" alt="Descargas de los archivos de todas las versiones"></a>
</p>

<p align="center">Crea tomos CBZ y CBR con capítulos de Mihon o de cualquier fuente con una estructura de carpetas similar.</p>
<p align="center">
  <a href="https://github.com/Izaya1024/Tomori/releases/latest"><img src="docs/brand/download-es.svg" width="256" alt="Descargar Tomori para Windows x64"></a><br>
  Windows x64 · Versión portable
</p>
<p align="center">
  <a href="docs/guia.md">Guía de uso</a> ·
  <a href="CHANGELOG.md">Historial de cambios</a> ·
  <a href="https://github.com/Izaya1024/Tomori/issues/new?template=01-error.yml">Reportar un error</a> ·
  <a href="https://github.com/Izaya1024/Tomori/issues/new?template=02-mejora.yml">Sugerir una mejora</a>
</p>

## Por qué nació Tomori

Para leer en un Nabuk Aurora los capítulos descargados desde Mihon, tenía que convertir las imágenes WebP, limpiar las carpetas con varios scripts y comprimir cada tomo a mano. Creé Tomori para hacer todo ese trabajo en una sola ventana y poder revisar qué páginas acabarían en el lector.

![El editor distribuye 24 capítulos de El último tren de verano en tres tomos de ocho capítulos.](docs/screenshots/editor-es.png)

## Qué puedes hacer

| Tarea | En Tomori |
| --- | --- |
| Organizar tomos | Agrupa por cantidad, ajusta los límites o arrastra capítulos entre tomos. También puedes exportar por capítulo o como serie completa. |
| Leer antes de exportar | Haz doble clic en un capítulo para recorrer sus páginas y elegir una como portada. |
| Revisar créditos | El análisis automático agrupa posibles créditos por similitud. Las páginas dudosas se conservan por defecto. Puedes añadir referencias propias. |
| Gestionar portadas y duplicados | Importa una imagen o una carpeta de portadas. Revisa las copias idénticas y las variantes parecidas por separado. |
| Preparar varias series | Mantén varias series abiertas, exporta una selección y recupera la sesión al volver. |
| Verificar la salida | Revisa avisos, páginas y espacio estimado antes de exportar. Tomori comprueba los archivos generados. |
| Personalizar la aplicación | Elige español o inglés, configura los nombres de salida y guarda tus preferencias en el equipo o junto al programa. |

<details>
<summary><strong>Ver el recorrido en cinco capturas</strong></summary>

**Selecciona las series que quieres exportar.**

![Selecciona las series que quieres exportar.](docs/screenshots/series-es.png)

**Recorre las páginas de un capítulo antes de decidir qué conservar.**

![Recorre las páginas de un capítulo antes de decidir qué conservar.](docs/screenshots/preview-es.png)

**Revisa las coincidencias de créditos en grupo o página por página.**

![Revisa las coincidencias de créditos en grupo o página por página.](docs/screenshots/credits-es.png)

**Elige una portada para cada tomo o importa una carpeta completa.**

![Elige una portada para cada tomo o importa una carpeta completa.](docs/screenshots/covers-es.png)

**Comprueba el tamaño estimado y los avisos antes de confirmar.**

![Comprueba el tamaño estimado y los avisos antes de confirmar.](docs/screenshots/review-es.png)

</details>

<img src="docs/brand/rail.svg" width="100%" alt="">

## Tu primer tomo

**¿Tus mangas vienen de otra fuente?** Abre la carpeta de la serie. Cada capítulo debe tener su propia carpeta numerada, por ejemplo `001`, `Capítulo 2 - La partida` o `Ch. 2.5`. Coloca las imágenes directamente dentro y numéralas en orden de lectura (`001.webp`, `002.jpg`). Si vienen comprimidas, extráelas primero. Tomori funciona sin Mihon y sin sus metadatos.

Necesitas **Windows x64**. Tomori se probó en Windows 11. La compatibilidad con Windows 10 sigue pendiente de confirmación. Para CBZ basta con el ZIP de Tomori. Para CBR también necesitas WinRAR con `Rar.exe` en su ubicación predeterminada de Archivos de programa.

1. Descarga el ZIP de Windows de la [última versión](https://github.com/Izaya1024/Tomori/releases/latest), por ejemplo, `Tomori-1.0.0-Windows-x64.zip`. Extrae toda la carpeta y abre `Tomori.exe`.
2. Abre la carpeta de la serie, con una subcarpeta por capítulo.
3. Elige cuántos capítulos incluir por tomo y ajusta los cortes. Por ejemplo, para separar el primer tomo después del capítulo 7, cambia **Hasta** a 7.
4. Revisa los créditos, los duplicados y la portada de cada tomo. Una ilustración repetida puede parecer un crédito.
5. Selecciona CBZ o CBR, elige un destino fuera de la serie y confirma el resumen. Pulsa **F1** para abrir la ayuda.

> El ejecutable se distribuye sin firma digital. Windows puede mostrar una advertencia al abrirlo. Puedes comparar el SHA-256 del ZIP con el archivo `SHA256SUMS.txt` de la misma versión.

### Imágenes y carpetas

Tomori copia los JPEG originales y convierte **WebP, PNG, GIF, TIFF y AVIF** compatibles a JPEG sin cambiar la resolución. En imágenes animadas o multipágina utiliza la primera imagen. Excluye XML y `.nomedia` de la exportación. También puedes guardar las carpetas JPG junto a los tomos.

<details>
<summary><strong>Comparar la carpeta de entrada con el CBZ exportado</strong></summary>

En este ejemplo se importa una portada externa. Tomori la coloca al principio del primer capítulo como `0000.jpg`. Si eliges una página del tomo, Tomori la mueve al inicio de la copia exportada.

**Antes**

```text
El último tren de verano/
├── Capítulo 1 - El andén/
│   ├── 001.webp
│   ├── 002.webp
│   ├── ComicInfo.xml
│   └── .nomedia
└── Capítulo 2 - La partida/
    ├── 001.png
    └── 002.jpg
```

**Después**

```text
Tomo 1.cbz
├── Capítulo 1/
│   ├── 0000.jpg
│   ├── 0001.jpg
│   └── 0002.jpg
└── Capítulo 2/
    ├── 0001.jpg
    └── 0002.jpg
```

</details>

## Privacidad

Tomori procesa tus imágenes en el equipo, sin conexión ni cuenta, y conserva los originales. Los respaldos de configuración incluyen rutas personales sin cifrar. Evita adjuntarlos a informes públicos.

<img src="docs/brand/rail.svg" width="100%" alt="">

## Tecnologías

| Tecnología | Función |
| --- | --- |
| Electron | Ventanas de escritorio y comunicación entre la interfaz y el proceso principal mediante IPC. |
| JavaScript y Node.js | Organización de capítulos, acceso al sistema de archivos y persistencia de la sesión. |
| HTML y CSS | Editor de tomos, visor de páginas y diálogos de revisión. |
| Sharp | Lectura de imágenes, generación de miniaturas y conversión a JPEG. |
| yazl y yauzl | Creación y verificación de los archivos ZIP que forman los CBZ. |
| WinRAR | Creación y comprobación de CBR mediante `Rar.exe`. |
| ESLint, Prettier y `node:test` | Análisis estático, control de formato y pruebas automatizadas. |

### Arquitectura

`src/main` gestiona las ventanas y las solicitudes de `src/renderer` a través del puente IPC. Los módulos de `src/services` analizan imágenes, verifican archivos y guardan datos. Las reglas compartidas están en `src/shared` y las traducciones en `src/locales`.

[Arquitectura del sistema](docs/arquitectura.md) · [Decisiones de arquitectura](docs/adr/README.md)

<details>
<summary><strong>Desarrollo, pruebas y distribución</strong></summary>

Desde la raíz del proyecto, con Node.js 26 y npm en Windows x64, instala las dependencias y ejecuta Tomori.

```sh
npm ci
npm start
```

| Comando | Resultado |
| --- | --- |
| `npm run check` | Comprueba el código, el formato y la documentación, y ejecuta las pruebas. |
| `npm run check:package` | Verifica la distribución y el arranque después de `npm run package`. |
| `npm run test:rar` | Incluye las pruebas de CBR con WinRAR instalado. |
| `npm run package` | Genera la aplicación en `dist/Tomori-win32-x64`. |
| `npm run release` | Valida el proyecto y prepara el ZIP y `SHA256SUMS.txt` en `dist/<version>/`. |

La preparación de la distribución se detiene si la carpeta de versión ya existe. La publicación en GitHub es manual.

[Informe de validación de la versión 1.0.0](docs/validacion-1.0.0.md) · [Notas de publicación](docs/v1.0.0.md)

</details>

## Contribuir

Antes de publicar, revisa los [issues existentes](https://github.com/Izaya1024/Tomori/issues?q=is%3Aissue). Los reportes son públicos. Usa ejemplos ficticios y oculta nombres, rutas personales y datos privados en las capturas.

- [Reportar un error](https://github.com/Izaya1024/Tomori/issues/new?template=01-error.yml). Indica la versión de Tomori, qué ocurrió y cómo reproducirlo.
- [Sugerir una mejora](https://github.com/Izaya1024/Tomori/issues/new?template=02-mejora.yml). Explica qué problema resolvería. También puedes proponer cambios en la documentación.
- [Comunicar una vulnerabilidad en privado](https://github.com/Izaya1024/Tomori/security/advisories/new). Evita publicar detalles de seguridad en un issue.

## Licencia

[MIT](LICENSE) © 2026–2027 [Izaya1024](https://github.com/Izaya1024). Consulta las licencias de terceros en la ayuda de Tomori. [Nunito · SIL OFL 1.1](docs/brand/LICENSE-Nunito.txt)

<img src="docs/brand/sunset.svg" width="100%" alt="">
