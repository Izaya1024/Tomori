# ADR-001 · Electron y separación de procesos

[Índice](README.md) · [English](en/001-electron.md)

**Adoptada en Tomori 1.0.0 · Registro retrospectivo**

## Contexto

El editor necesita miniaturas, diálogos de Windows y acceso a carpetas locales. Una página que muestra imágenes no necesita acceso general a Node.js.

## Decisión

Ejecutar la interfaz en un renderizador aislado. El script de precarga expone operaciones concretas en `window.api`. El proceso principal comprueba la ventana, el marco y la URL antes de atender las solicitudes IPC.

## Consecuencias

El editor puede cambiar sin duplicar el acceso al disco. A cambio, una operación nueva puede exigir cambios en el puente y en el controlador. Validar el origen no sustituye la validación de los argumentos. El proceso principal sigue siendo sensible al trabajo síncrono prolongado.

## Qué comprobar al modificarla

Definir un canal por operación, validar los datos en el proceso principal y comprobar que una vista ajena no pueda invocarlo.

## Código relacionado

- [`src/main/index.js`](../../src/main/index.js)
- [`src/main/bridge.js`](../../src/main/bridge.js)
- [`src/main/ipc.js`](../../src/main/ipc.js)
- [`src/renderer/session.js`](../../src/renderer/session.js)
