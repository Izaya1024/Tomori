# Validación de Tomori 1.0.0

Entorno de prueba local con Windows 11 x64 (compilación 26300), Node.js 26.8.1 y Electron 45.8.3.

- `npm run check` y `npm run test:rar` completaron 17 pruebas cada uno.
- Dos series con 25 y 33 capítulos sumaron 493 JPEG y 849 WebP. La clasificación automática apartó 124 imágenes de la segunda serie. No se evaluó manualmente cada decisión.
- Se exportaron siete tomos por formato con 1.218 páginas por conjunto. Se verificaron la estructura y la integridad de los archivos. Se decodificaron los JPEG preparados para CBZ y se comprobaron sus dimensiones frente a los originales.
- Se simularon falta de espacio en un lote y ausencia de WinRAR. Se probó la desaparición de una página durante la exportación con un destino previo.
- Se comprobaron el editor, las portadas y la revisión de exportación en ambos idiomas con ventanas de 930 × 680, 1366 × 720, 1536 × 816, 1706 × 914 y 1920 × 1024 píxeles lógicos.
- Se extrajo el ZIP, se verificó su SHA-256 y se comprobó el arranque del ejecutable con un perfil local aislado y con el indicador portable.

## Carga de exportación CBZ

Conversión y verificación completa de un tomo por ejecución con una imagen PNG de 240 × 320 repetida en capítulos de 100 páginas.

| Páginas | Segundos |
| ---: | ---: |
| 100 | 3,57 |
| 500 | 17,99 |
| 1.000 | 35,47 |
| 5.000 | 176,06 |

El pico de memoria residente del proceso Node durante la sesión completa, incluidas las series reales, fue de unos 262 MiB. Estas mediciones excluyen la interfaz de Electron. Los tiempos dependen del equipo y de las imágenes.

## Límites

Quedan sin comprobar Windows 10, cambios físicos de escala y monitor, desconexión física de una unidad externa y lectura en un dispositivo de tinta electrónica. El ejecutable se distribuye sin firma digital.
