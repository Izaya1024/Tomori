# ADR-005 · CBZ con ZIP y CBR con WinRAR

[Índice](README.md) · [English](en/005-export.md)

**Adoptada en Tomori 1.0.0 · Registro retrospectivo**

## Contexto

Cada lector espera un contenedor válido con páginas ordenadas. La portada elegida debe ir primero y los capítulos deben conservar sus carpetas. Un error en un tomo no debería obligar a rehacer los anteriores.

## Decisión

Preparar cada tomo en un directorio temporal del destino. Crear CBZ con yazl y leerlo con yauzl. Para CBR, ejecutar `Rar.exe` con una lista ordenada. Verificar antes de mover el resultado a su ubicación final.

## Consecuencias

CBZ funciona sin instalar un compresor. CBR depende de WinRAR. La verificación completa requiere más lecturas y la preparación necesita espacio adicional. La recuperación opera por tomo, sin garantizar una transacción atómica para todo el lote.

## Qué comprobar al modificarla

Verificar el orden de entradas, una portada externa, un archivo dañado y una cancelación durante el segundo tomo. Comprobar que el primero sigue disponible y que el reintento excluye los tomos terminados.

## Código relacionado

- [`src/services/core.js`](../../src/services/core.js)
- [`src/services/verify.js`](../../src/services/verify.js)
- [`src/services/output.js`](../../src/services/output.js)
- [`src/renderer/export.js`](../../src/renderer/export.js)
- [`tests/export.test.js`](../../tests/export.test.js)
- [`tests/recovery.test.js`](../../tests/recovery.test.js)
