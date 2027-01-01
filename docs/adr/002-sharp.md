# ADR-002 · Conversión local con Sharp

[Índice](README.md) · [English](en/002-sharp.md)

**Adoptada en Tomori 1.0.0 · Registro retrospectivo**

## Contexto

Un lector puede rechazar un WebP aunque se renombre con extensión JPG. Además, volver a comprimir un JPEG ya válido supone otra pérdida de calidad.

## Decisión

Seleccionar candidatos por extensión y consultar el formato real con Sharp. Si es JPEG, probar la decodificación y copiar los bytes. En los demás casos, componer la transparencia sobre blanco y codificar a JPEG sin redimensionar la página.

## Consecuencias

El procesamiento funciona sin conexión. Las miniaturas de análisis se generan aparte. La conversión puede perder información, solo toma la primera imagen de una animación y requiere distribuir los binarios nativos de Sharp para la plataforma.

## Qué comprobar al modificarla

Comparar dimensiones y formato decodificado. Para una entrada JPEG, comprobar además que los bytes de la copia coincidan. Probar el ejecutable empaquetado en la plataforma de destino.

## Código relacionado

- [`src/services/core.js`](../../src/services/core.js)
- [`src/services/preflight.js`](../../src/services/preflight.js)
- [`src/services/verify.js`](../../src/services/verify.js)
- [`tests/export.test.js`](../../tests/export.test.js)
