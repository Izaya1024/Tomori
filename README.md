# Tomori 灯

Aplicación local para Windows x64 que transforma carpetas de capítulos de Mihon en tomos CBZ o CBR. Interfaz en español, creada con Electron, Sharp y yazl.

## Uso

1. Abre Tomori.exe desde su carpeta completa. Elige la carpeta de una serie, con una subcarpeta por capítulo.
2. Revisa los capítulos detectados y los saltos de numeración. Elige cuántos capítulos incluir por tomo y ajusta cada corte con «Hasta». También puedes exportar por capítulo o como serie completa.
3. Opcionalmente selecciona una carpeta de imágenes de referencia. Compara la página de la izquierda con la referencia de la derecha. Desmarca las páginas que quieras conservar. La detección compara gradientes y luminosidad y puede equivocarse.
4. Elige una portada para cada tomo después de definir los cortes. Si eliges una página de ese tomo se mueve al inicio de la copia. Una portada externa se agrega como página adicional.
5. Elige CBZ o CBR y exporta a una carpeta fuera de la serie. El formato CBR requiere Rar.exe en la instalación estándar de WinRAR en Archivos de programa.

Cada exportación crea un directorio nuevo. Conserva los originales, genera carpetas por capítulo y deja copias de las páginas descartadas en Papelera créditos. Reserva espacio para las imágenes y los archivos comprimidos. Cada archivo mantiene una carpeta por capítulo, por ejemplo Tomo 1.cbr → Capítulo 1 → 0001.jpg. La portada elegida ocupa 0000.jpg dentro del primer capítulo.

Admite JPG, JPEG, PNG, WebP, GIF, TIFF y AVIF compatibles con Sharp. Se copia el JPEG original y se convierte el resto a JPG con calidad 94, sin cambiar la resolución. En archivos animados o multipágina se usa la primera imagen. XML y .nomedia quedan fuera. Los capítulos se ordenan por número, incluidos especiales como 182.1.

## Desarrollo

Con Node.js 26 y npm en Windows, ejecuta:

```sh
npm ci
npm test
npm start
npm run package
```

Para incluir la prueba con WinRAR ejecuta `node test.js --rar`. El ejecutable y sus dependencias quedan en `dist/Tomori-win32-x64`. Para distribuir la aplicación se necesita la carpeta completa. Las pruebas generan imágenes sintéticas.
