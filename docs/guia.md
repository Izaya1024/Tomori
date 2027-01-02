# Guía de Tomori

Aplicación de escritorio para Windows x64 que transforma capítulos de Mihon y de otras fuentes con una estructura de carpetas similar en tomos CBZ o CBR. Interfaz en español e inglés, creada con Electron, Sharp y yazl.

## Preparar una serie de cualquier fuente

Tomori lee carpetas locales. Puedes organizar las imágenes a mano, usar una descarga de Mihon o extraer los capítulos de otra aplicación. No necesitas instalar Mihon, crear archivos XML ni añadir `.nomedia`.

```text
Mi serie/
├── 001/
│   ├── 001.jpg
│   └── 002.webp
├── Chapter 2 - La partida/
│   └── 001.png
└── Capítulo 2,5/
    └── 001.jpg
```

Selecciona `Mi serie`. Los capítulos aparecerán como 1, 2 y 2.5. Si la carpeta seleccionada no contiene capítulos reconocibles, Tomori también busca series un nivel más abajo.

- Guarda una imagen por página directamente dentro de cada capítulo. Extrae los archivos comprimidos y separa los documentos multipágina en imágenes antes de importar.
- Usa números únicos. `001` y `Capítulo 1` se interpretan como el mismo capítulo. Una carpeta sin número reconocible se omite.
- Numera las páginas en orden de lectura. Si un capítulo numerado no contiene imágenes compatibles, añade las páginas o mueve esa carpeta fuera de la serie antes de exportar.

[Cómo se detectan y procesan las series](arquitectura.md)

## Uso

1. Abre Tomori.exe desde su carpeta completa. Elige la carpeta de una serie, con una subcarpeta por capítulo.
2. Revisa los capítulos detectados y los saltos de numeración. Elige cuántos capítulos incluir por tomo y ajusta los límites con «Desde» y «Hasta». También puedes exportar por capítulo o como serie completa.
3. Tomori compara miniaturas locales al abrir la serie. Separa plantillas horizontales similares que aparecen cerca de los extremos en al menos tres capítulos. Las coincidencias dudosas se conservan por defecto. Revisa los grupos antes de exportar, ya que una página del manga repetida también puede coincidir. Puedes añadir referencias propias.
4. Elige una portada para cada tomo después de definir los cortes. Si eliges una página de ese tomo se mueve al inicio de la copia. Una portada externa se agrega como página adicional.
5. Elige CBZ o CBR y exporta a una carpeta fuera de la serie. El formato CBR requiere Rar.exe en la instalación estándar de WinRAR en Archivos de programa.

Por defecto, cada serie tiene su propia carpeta de salida. Conserva los originales, agrupa las imágenes por capítulo dentro del archivo y deja las páginas descartadas en Papelera. Reserva espacio para las imágenes y los archivos comprimidos. Cada archivo mantiene una carpeta por capítulo, por ejemplo Tomo 1.cbr → Capítulo 1 → 0001.jpg. La portada elegida ocupa 0000.jpg dentro del primer capítulo.

Admite JPG, JPEG, PNG, WebP, GIF, TIFF y AVIF compatibles con Sharp. Se copia el JPEG original y se convierte el resto a JPG con calidad configurable (94 por defecto), sin cambiar la resolución. En archivos animados o multipágina se usa la primera imagen. XML y .nomedia quedan fuera. Los capítulos se ordenan por número, incluidos especiales como 182.1.

## Varias series

Selecciona varias carpetas con Ctrl+clic o arrástralas a Tomori. También puedes abrir una carpeta que contenga directamente las series. Las rutas repetidas se omiten. Ctrl+O añade carpetas y Ctrl+Tab cambia de serie (con Mayús, en sentido inverso).

En «Series» puedes editar cada manga, abrir su carpeta, repetir el análisis o quitarlo de la sesión. Cada serie mantiene sus propios tomos, decisiones, portadas y formato. Ctrl+E exporta la serie activa. Ctrl+Mayús+E abre la selección de series.

Marca las series que quieras y pulsa «Exportar selección». El destino es común y cada serie tiene su propia carpeta. Revisa las advertencias juntas antes de empezar. La cola avanza en orden. Puedes cancelar incluso durante un tomo. Los conflictos de archivos se resuelven según las preferencias de cada serie. Al terminar puedes reintentar solo los tomos pendientes desde el resumen.

## Revisión y verificación

Al exportar, Tomori comprueba las imágenes originales, la numeración, las portadas y el espacio de destino. Busca saltos entre nombres con un prefijo común y números finales antes de aplicar descartes. Un salto es una pista que puedes revisar en el visor. Si falta una portada externa puedes aceptar el uso de la primera página. Los errores de una serie permiten continuar con las demás.

La revisión aparece si hay incidencias. Para verla siempre activa la opción en Preferencias → Exportación. El tamaño de cada tomo se estima con los JPEG originales y una muestra de hasta cuatro conversiones por tomo. El espacio necesario también considera los archivos temporales, las carpetas adicionales y la papelera. El tamaño real puede variar.

Cada tomo se prepara por separado. La verificación básica contrasta la lista de archivos y su orden con las páginas previstas. La completa, activa por defecto, también comprueba los JPEG preparados, el contenido y CRC del CBZ o la integridad del CBR mediante WinRAR. El tomo se publica solo tras superar las comprobaciones. Al cancelar, la operación en curso puede tardar unos segundos en detenerse. Los tomos terminados se conservan y el temporal incompleto se elimina.

El resumen indica cuánto ocupan los archivos finales y cuántas imágenes se convirtieron o descartaron. «Guardar informe» permite elegir dónde escribir el TXT. El informe incluye rutas locales.

## Preferencias y última sesión

Abre el engranaje junto a «Abrir serie». Solo «Guardar cambios» actualiza los valores predeterminados. Los cambios del editor se limitan a la serie actual. La ventana y el panel lateral pueden recordar su estado de forma independiente.

- Al terminar, pulsa «Abrir carpeta» para ver los archivos o cierra el resumen con la × para seguir editando. Si prefieres que la carpeta se abra siempre, activa «Abrir la carpeta al terminar» en Preferencias → General.
- Tomos incluye nombres predefinidos y plantillas. Por ejemplo, `{manga} - Tomo {numero:02} [{inicio}-{fin}]` genera «Serie - Tomo 01 [1-10]». Los nombres editados a mano tienen prioridad.
- Limpieza permite ajustar créditos, duplicados y papelera. Al desactivar la papelera, los descartes quedan fuera de la exportación y sus originales permanecen intactos.
- Exportación permite elegir formato, calidad JPG, carpetas adicionales y destino. Si ya existe la carpeta, se puede preguntar, crear una copia numerada o reemplazar los archivos de tomo coincidentes con respaldo. Las subcarpetas existentes se conservan y las nuevas se numeran.

Al abrir Tomori puedes retomar todas las series abiertas o descartar su sesión. Se guardan rutas, distribución, portadas, decisiones y ajustes de la edición, sin duplicar las imágenes ni guardar el historial de deshacer. Al iniciar una sesión nueva se pide confirmación antes de sustituir la anterior. Mantén las imágenes en sus ubicaciones originales. Si mueves la carpeta completa podrás localizarla al continuar.

Por defecto los datos se guardan en la carpeta de usuario de Tomori en %APPDATA%. Restablecer preferencias no borra la biblioteca de créditos. Borrar sus decisiones requiere confirmación.

## Portadas y páginas repetidas

En «Gestionar portadas» se pueden importar imágenes por número de tomo desde una carpeta. Se admiten nombres como 01.jpg, Tomo 2.png y Vol. 03.webp. Si hay varias candidatas, elige una antes de aplicar. La portada personalizada va siempre al inicio del archivo.

- «Portadas repetidas» compara las primeras páginas verticales a color dentro de cada tomo. Por defecto se conserva una copia por conjunto de archivos idénticos. Una portada importada sustituye a todas las copias repetidas salvo que desactives esa opción en «Por tomo». Las variantes visualmente parecidas requieren revisión.
- «Otras páginas» conserva las coincidencias por defecto. Amplía una miniatura y marca solo las imágenes que deban quedar fuera del tomo.
- «Aplicar cambios» actualiza la selección antes de exportar. Ctrl+Z permite deshacerla. Al mover capítulos se recalculan las coincidencias en cada tomo.

Por defecto se generan archivos CBZ o CBR y, si hubo descartes, una papelera organizada por categoría. Activa «Guardar también carpetas JPG» para conservar las imágenes convertidas fuera de los archivos. La conversión a JPEG se realiza con Sharp. Los JPEG existentes se copian sin recompresión.

## Editor de tomos

Selecciona un tomo para editarlo. En modo Manual se crea un tomo vacío y todos los capítulos quedan disponibles en Sin asignar. En modo Cantidad, los intervalos se rellenan al abrir la serie. Al recortar un intervalo, los capítulos salen hacia el tomo vecino o quedan sin asignar. Al ampliarlo, se trasladan desde sus tomos de origen.

- Usa Ctrl o Mayús para seleccionar varios capítulos. Arrástralos a un tomo o usa el menú de destino.
- Haz doble clic en un capítulo o pulsa Enter para abrir el lector. Usa las flechas o la barra inferior para cambiar de página y Esc para salir. Puedes elegir una página como portada o soltar una imagen sobre la portada del editor.
- El menú de tres puntos permite renombrar, dividir, fusionar, ordenar y eliminar tomos. Al eliminar un tomo sus capítulos quedan sin asignar.
- Ctrl+Z revierte hasta 60 cambios durante la sesión. El historial de deshacer se reinicia al cerrar.

No se exportan capítulos sin asignar. Tomori avisa si hay capítulos pendientes y bloquea nombres duplicados o no válidos y tomos vacíos.

## Revisión de créditos

Las flechas izquierda y derecha conservan o separan el grupo. Haz clic en una miniatura para ampliarla o marca páginas individuales. Ctrl+Z deshace la última decisión. Enter o Listo confirma y Esc cancela. Las decisiones explícitas del análisis automático se guardan como huellas de miniaturas en credits-v1.json dentro de la carpeta de datos local de Tomori. Se aplican a imágenes con la misma huella al abrir otra serie. Las referencias manuales se usan solo en la sesión.

El detector no lee texto. Puede omitir anuncios únicos y plantillas nuevas. Cada categoría de la papelera reúne las imágenes sin subcarpetas por capítulo. Por ejemplo, `Papelera/Créditos/Capítulo 151 - 001.webp` conserva el formato original. Si un nombre se repite se añade un sufijo como (2). No se modifica la descarga original.

## Estructura del proyecto

- `src/main` gestiona la ventana de Electron y los mensajes entre procesos.
- `src/renderer` contiene la interfaz y el estado de la sesión activa.
- `src/services` analiza las imágenes, guarda datos y genera y verifica los tomos.
- `src/shared` reúne las reglas de edición, portadas y preferencias.
- `assets` contiene los iconos y las ilustraciones.
- `tests` contiene las pruebas automatizadas por funcionalidad.

## Almacenamiento y respaldos

En Preferencias → Almacenamiento puedes elegir «En este equipo» o «Junto a Tomori». Al guardar, confirma el reinicio. Si el destino ya tiene datos, elige entre abrir los existentes o trasladar la configuración actual. Tomori conserva el origen y respalda los datos antes de sustituirlos. No cambies de modo durante un análisis o una exportación.

En modo portable conserva la carpeta **Datos** y el indicador **portable.ini** junto a Tomori.exe. Para actualizar, extrae la nueva versión en otra carpeta y copia ambos elementos con Tomori cerrado. Los archivos de la misma unidad se referencian mediante rutas relativas. Mueve las carpetas de mangas y portadas manteniendo la misma disposición. Las rutas de otras unidades siguen siendo absolutas.

Si la unidad no permite escribir, el inicio ofrece usar el perfil local por esta vez o abrir los datos portables en solo lectura. En este último caso los cambios se pierden al cerrar. Windows y Electron pueden crear archivos temporales en el equipo.

«Crear respaldo» guarda en un ZIP las preferencias, la sesión, las rutas, el estado de la ventana y las decisiones de limpieza. No guarda imágenes, exportaciones ni cachés. Contiene rutas personales sin cifrar. Al restaurar, revisa el resumen y confirma el reinicio. El límite es de 64 MB sin comprimir. Los respaldos portables resuelven las rutas desde la ubicación de Tomori al restaurar.

La carpeta Respaldos de cada perfil conserva los tres últimos ZIP automáticos. Los respaldos manuales se gestionan por separado.

## Idioma, ayuda y diagnóstico

En Preferencias → General elige Español o English y guarda para cambiar el idioma sin reiniciar. En Tomos → Idioma de los nombres puedes usar el idioma de la interfaz o fijar español o inglés para los nombres predeterminados de los tomos y las carpetas de capítulos. Se respetan las plantillas personalizadas y los nombres editados. Los archivos ya exportados se mantienen intactos.

F1 abre la ayuda local, los atajos y la información del sistema. Ctrl + , abre Preferencias y Ctrl + B alterna el panel lateral. En el editor usa Ctrl + N para crear un tomo, F2 para renombrarlo, Ctrl + A para seleccionar los capítulos y Esc para desmarcarlos. En el visor, Inicio y Fin van a los extremos del capítulo y Ctrl + flecha izquierda o derecha cambia de capítulo dentro del tomo.

El diagnóstico se copia solo cuando lo solicitas. Incluye versión, plataforma, arquitectura, modo de almacenamiento, idioma y compatibilidad con formatos. No contiene rutas, nombres de usuario ni títulos de series. La detección de créditos se ejecuta al abrir una serie si están activos el análisis de apertura y la detección automática. Las referencias propias son opcionales.

## Identidad visual

El símbolo de Tomori reúne las hojas de un libro abierto y un farol de papel. El logo horizontal está en `assets/icons/tomori.svg` y se usa sobre índigo oscuro (#1F1E39). El farol combina coral (#F56B48) y crema (#FFF0D8). La versión monocromática usa el color del texto cuando se inserta en línea.

El archivo maestro es `assets/icons/lantern.svg`. Ejecuta `npm run icons` para regenerar el logo horizontal, la variante monocromática, el PNG y el icono de Windows. Por debajo de 32 píxeles se simplifican los pliegues.

## Desarrollo

Con Node.js 26 y npm en Windows, ejecuta:

```sh
npm ci
npm run check
npm start
npm run package
```

El comando `npm run check` ejecuta ESLint, comprueba el formato con Prettier y ejecuta las pruebas. Para aplicar el formato usa `npm run format`.

Para incluir la prueba con WinRAR ejecuta `npm run test:rar`. El ejecutable y sus dependencias quedan en `dist/Tomori-win32-x64`. Para distribuir la aplicación se necesita la carpeta completa. Las pruebas generan imágenes sintéticas.


