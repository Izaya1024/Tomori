# ADR-004 · Perfil local y modo portable

[Índice](README.md) · [English](en/004-storage.md)

**Adoptada en Tomori 1.0.0 · Registro retrospectivo**

## Contexto

Una aplicación que se ejecuta tras extraer un ZIP puede estar en una carpeta sin permisos de escritura. Un usuario que la lleva en una unidad externa también puede querer trasladar la sesión.

## Decisión

Usar por defecto el perfil local de Electron. Con `portable.ini`, usar `Datos` junto al ejecutable. Al migrar, validar el destino, respaldar los perfiles pertinentes y cambiar el indicador al final.

## Consecuencias

Las rutas de la misma unidad pueden ser relativas. Si cambia la estructura de carpetas, pueden dejar de resolverse. Los respaldos contienen rutas sin cifrar y no incluyen las imágenes. El cambio de perfil requiere reiniciar.

## Qué comprobar al modificarla

Simular un destino con datos previos, una escritura fallida y una unidad de solo lectura. Verificar que el origen se conserva y las rutas se resuelven desde la nueva ubicación.

## Código relacionado

- [`src/main/data.js`](../../src/main/data.js)
- [`src/services/storage-mode.js`](../../src/services/storage-mode.js)
- [`src/services/profile.js`](../../src/services/profile.js)
- [`src/services/backup.js`](../../src/services/backup.js)
- [`tests/profile.test.js`](../../tests/profile.test.js)
