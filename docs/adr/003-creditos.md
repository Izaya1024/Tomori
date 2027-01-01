# ADR-003 · Créditos por similitud visual

[Índice](README.md) · [English](en/003-credits.md)

**Adoptada en Tomori 1.0.0 · Registro retrospectivo**

## Contexto

Una página de créditos puede repetirse con pequeñas variaciones. También se repiten ilustraciones legítimas. Una coincidencia visual por sí sola no basta para descartar una página.

## Decisión

Comparar miniaturas y combinar la similitud con el contraste, la orientación, la posición en el capítulo y la recurrencia entre capítulos. Conservar por defecto los casos dudosos y ofrecer revisión agrupada. Tratar las referencias manuales como una vía independiente.

## Consecuencias

Las reglas son inspeccionables y funcionan sin modelos externos. Pueden omitir créditos únicos o confundir ilustraciones repetidas. Una página con marca de agua no se retoca. La detección decide sobre páginas completas.

## Qué comprobar al modificarla

Probar la misma plantilla en dos y tres capítulos, una ilustración vertical repetida y una página protegida por una decisión anterior. Evaluar los falsos positivos antes de cambiar los umbrales.

## Código relacionado

- [`src/services/credits.js`](../../src/services/credits.js)
- [`src/services/duplicates.js`](../../src/services/duplicates.js)
- [`src/renderer/review.js`](../../src/renderer/review.js)
- [`tests/credits.test.js`](../../tests/credits.test.js)
