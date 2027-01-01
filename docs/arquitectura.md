# <img src="brand/architecture-es.svg" alt="Tomori · Arquitectura del sistema" width="100%">

[README](../README.md) · [Español](arquitectura.md) · [English](architecture.md) · [ADR](adr/README.md)

Este documento describe Tomori 1.0.0. Sigue el recorrido de un capítulo desde su carpeta hasta el lector. Los dos primeros diagramas adaptan las vistas de contexto y contenedores de C4 a una aplicación de escritorio. Los demás muestran módulos y comportamiento.

**Para orientarte:** [Entrada](#1) · [Procesos](#2) · [Código](#3) · [Edición](#4) · [Imágenes](#5) · [Exportación](#6) · [Perfil](#7) · [Recuperación](#8) · [Pruebas y límites](#9)

<a name="1"></a>
## 1. Contexto y estructura de entrada

Tomori nació para preparar descargas de Mihon para un Nabuk Aurora. La entrada real es un árbol de directorios locales. Puedes usar otra aplicación o crear las carpetas a mano. Tomori no consulta una cuenta, una base de datos de Mihon ni un catálogo de editoriales.

```mermaid
flowchart TB
  M["Mihon"] --> F["Carpetas de capítulos"]
  O["Otra fuente o colección manual"] --> F
  F --> T["Tomori"]
  U["Persona que edita"] -->|Decisiones| T
  T --> Z["CBZ"]
  T --> W["WinRAR"] --> R["CBR"]
  Z -->|Copia manual| L["Lector electrónico"]
  R -->|Copia manual| L
  class T core
  class F,Z,R file
  class M,O,U,L,W ui
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

```text
Biblioteca/
└── Mi serie/
    ├── 001/
    │   ├── 001.jpg
    │   └── 002.webp
    ├── Chapter 2 - La partida/
    │   └── 001.png
    └── Capítulo 2,5/
        └── 001.jpg
```

1. Al abrir la serie, [discover](../src/services/collection.js) resuelve su ruta real y evita procesar dos veces el mismo directorio. Si la selección no tiene capítulos válidos, prueba sus subcarpetas como series una sola vez. Así también se puede elegir la biblioteca del ejemplo.
2. [scan](../src/services/core.js) reconoce prefijos como `Capítulo`, `Cap.`, `Chapter` y `Ch.` o un número inicial o tras `#`. Quita ceros iniciales y normaliza la coma decimal. El ejemplo da `1`, `2` y `2.5`. Dos carpetas como `001` y `Capítulo 1` generan un error de número repetido.
3. Solo cuentan los archivos de imagen directos de cada capítulo. La comparación numérica de nombres ordena `2.jpg` antes de `10.jpg`. Se omiten XML, `.nomedia` y carpetas sin número. Los capítulos numerados sin imágenes se registran para la revisión. El usuario debe extraer los archivos comprimidos antes de importar.

<a name="2"></a>
## 2. Procesos, IPC y seguridad

El renderizador conserva las decisiones de edición. El proceso principal coordina las operaciones con acceso al disco y los procesos externos. El puente de precarga pertenece al proceso de renderizado y se ejecuta en un contexto aislado.

```mermaid
flowchart TB
  subgraph R["Proceso de renderizado"]
    A["Interfaz · HTML y JavaScript"] <--> B["Precarga aislada · window.api"]
  end
  B <-->|IPC| C
  subgraph P["Proceso principal"]
    C["Control del remitente · ipc.js"] --> D["Controladores"]
    D --> E["Servicios de imágenes y archivos"]
    D --> G["Perfil y respaldos"]
  end
  E --> H["Disco local"]
  G --> H
  E -->|CBR| I["Rar.exe"]
  class A ui
  class B,C accent
  class D,E,G core
  class H,I file
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

- [main/index.js](../src/main/index.js) crea la ventana con `contextIsolation` y `sandbox` activados y `nodeIntegration` desactivado. Bloquea la navegación de la ventana y la creación de ventanas adicionales. [La política de contenido](../src/renderer/index.html) restringe las fuentes de recursos de la interfaz.
- [bridge.js](../src/main/bridge.js) expone métodos concretos en `window.api`. Por ejemplo, `api.scan(paths)` devuelve una promesa con series y errores. `analysis` y `progress` llevan avances en sentido inverso.
- [ipc.js](../src/main/ipc.js) verifica que las solicitudes provengan de la ventana esperada, su marco principal y la URL local de entrada. El código que recibe rutas y nombres sigue siendo responsable de validarlos. [ADR-001](adr/001-electron.md)

<a name="3"></a>
## 3. Mapa del código

Las flechas indican qué módulo usa una capacidad. Los servicios son módulos de Node.js ejecutados desde el proceso principal. La cola de la interfaz decide qué serie procesar a continuación.

```mermaid
flowchart TB
  U["renderer"] --> A["Sesión y edición"]
  U --> B["Revisión y cola"]
  A --> C["shared"]
  B --> C
  C --> D["Reglas de tomos y portadas"]
  C --> E["i18n.js"] --> F["locales"]
  B -->|window.api| G["main"]
  G --> C
  G --> H["services"]
  H --> I["Análisis de páginas"]
  H --> J["Exportación y verificación"]
  H --> K["Almacenamiento"]
  class U,A,B ui
  class C,G,H core
  class D,E,F,I,J,K file
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

| Pregunta | Punto de entrada | Responsabilidad |
| --- | --- | --- |
| ¿Qué se restaura? | [session.js](../src/renderer/session.js) · [storage.js](../src/services/storage.js) | Releer la serie y reconciliar las decisiones guardadas. |
| ¿Quién modifica un tomo? | [editor.js](../src/renderer/editor.js) · [volumes.js](../src/shared/volumes.js) | Gestionar selecciones, rangos y asignaciones. |
| ¿Qué se excluye? | [review.js](../src/renderer/review.js) · [covers.js](../src/renderer/covers.js) · [cover-plan.js](../src/shared/cover-plan.js) | Combinar créditos y decisiones de portada por tomo. |
| ¿Dónde se procesa el lote? | [queue.js](../src/renderer/queue.js) · [export.js](../src/renderer/export.js) | Inspeccionar cada serie, estimar espacio y coordinar reintentos. |
| ¿Quién escribe el archivo? | [core.js](../src/services/core.js) · [verify.js](../src/services/verify.js) · [output.js](../src/services/output.js) | Preparar, verificar y publicar un tomo cada vez. |
| ¿Cómo se traducen los nombres? | [i18n.js](../src/shared/i18n.js) · [preferences.js](../src/shared/preferences.js) · [locales](../src/locales) | Separar idioma de interfaz y nombres predeterminados de salida. |

<a name="4"></a>
## 4. De la carpeta al plan de edición

```mermaid
flowchart TB
  A["Abrir carpeta"] --> B{"¿Capítulos válidos?"}
  B -->|No| C["Revisar estructura y numeración"] --> A
  B -->|Sí| D["Ordenar páginas y capítulos"]
  D --> E["Preparar tomos"]
  E -->|Análisis activado| F["Comparar miniaturas"]
  E -->|Sin análisis| G
  F --> G["Editar tomos y revisar exclusiones"]
  G --> H{"¿Validación correcta?"}
  H -->|No| G
  H -->|Sí| I["Preparar JPEG por capítulo"]
  I --> J["Crear y verificar CBZ o CBR"]
  J --> K["Publicar el tomo válido"]
  class A,D,E,F,I,J core
  class C,G ui
  class B,H accent
  class K file
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

Una serie contiene capítulos ordenados y cada capítulo contiene rutas de páginas. La sesión agrupa esos capítulos en tomos, con título, portada opcional y decisiones de descarte. Mover un capítulo cambia la asignación en memoria. El archivo original sigue donde estaba.

`Volumes.create` permite agrupar por cantidad, crear un tomo por capítulo, unir la serie completa o empezar con un tomo vacío. `move` quita los capítulos de sus tomos anteriores y reconstruye el destino según el orden de la serie. `validate` rechaza títulos inválidos, tomos vacíos y capítulos repetidos. La cola advierte si quedan capítulos sin asignar.

Por ejemplo, al terminar el primer tomo en el capítulo 2 de la serie anterior, el 2.5 puede ir al siguiente. Una portada externa añade `0000.jpg` al primer capítulo. Si la portada es una página del tomo, se adelanta en la copia. Si era la única página de otro capítulo, el constructor la conserva también allí para no dejarlo vacío.

<a name="5"></a>
## 5. Créditos, duplicados y conversión

```mermaid
flowchart TB
  A["Página original"] --> B["RGB · 16 × 16"]
  B --> C["Grupos de créditos · 12"]
  B --> D["Candidatos a duplicado · 8"]
  C --> E{"¿Decisión guardada?"}
  E -->|Sí| F["Aplicar decisión"]
  E -->|No| G["Evaluar repetición, posición y contraste"]
  G --> H["Separar, revisar o mantener"]
  D --> I["SHA-256 del archivo"]
  I --> J["Candidatos del tomo"]
  F --> K["Excluir créditos del análisis de copias"]
  H --> K
  J --> K
  K --> L["Aplicar reglas de portada y revisión"]
  class A,L file
  class B,C,D,I,J core
  class E accent
  class F,G,H,K ui
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

### Similitud visual

[credits.js](../src/services/credits.js) reparte la generación de miniaturas entre cuatro tareas asíncronas. Sharp compone la transparencia sobre blanco y genera 16 × 16 píxeles RGB. La caché guarda hasta 6.000 descripciones por ruta, tamaño y fecha de modificación.

Cada imagen se compara con el primer miembro de cada grupo. Se rechaza si el valor absoluto del logaritmo del cociente de proporciones supera 0,1. Después se suma la diferencia absoluta entre los 768 componentes. El presupuesto es `768 × tolerancia`, con 12 para créditos y 8 para duplicados. La búsqueda termina al encontrar el primer grupo compatible. Por eso el orden de entrada puede influir en los grupos.

Con la memoria activada se consultan decisiones por la firma SHA-256 de los píxeles de la miniatura. Para una plantilla nueva, la separación automática exige imágenes horizontales con contraste superior a 100, cerca de los extremos (cuatro páginas por lado), en al menos tres capítulos distintos. Se excluye la primera página de esta regla. Otras coincidencias pueden quedar pendientes y se mantienen por defecto. Las referencias propias usan otra comparación, con una huella de gradientes sobre una imagen gris de 9 × 8. [ADR-003](adr/003-creditos.md)

![Revisión agrupada de una tarjeta ficticia de créditos](screenshots/credits-es.png)

### Identidad de archivos y prioridad de portada

[duplicates.js](../src/services/duplicates.js) calcula SHA-256 sobre los bytes del archivo para los candidatos visuales. Una portada candidata es una primera página vertical con suficiente color y contraste. El plan se calcula por tomo y descuenta los créditos. Con la opción automática activa se conserva una copia por contenido idéntico entre las portadas repetidas. Una portada externa puede sustituir todas las copias repetidas. Las variantes solo parecidas y los duplicados interiores requieren revisión.

Para exportar, Sharp comprueba el formato real. Copia los JPEG válidos sin recomprimir y convierte las demás imágenes admitidas a JPEG sobre fondo blanco sin redimensionarlas. En archivos animados o multipágina usa la primera imagen. [ADR-002](adr/002-sharp.md)

<a name="6"></a>
## 6. Exportación y verificación

[preflight.js](../src/services/preflight.js) busca saltos en los nombres de página, comprueba la lectura de imágenes y estima el tamaño a partir de los JPEG y hasta cuatro conversiones de muestra por tomo. Una portada ausente permite recurrir a la primera página. Una imagen ilegible genera un error. La cola reserva espacio para los tomos anteriores, los temporales, la papelera y las carpetas JPG opcionales.

```mermaid
sequenceDiagram
  actor U as Usuario
  participant R as Interfaz
  participant M as Principal vía IPC
  participant S as Servicios
  participant F as Disco
  U->>R: Exportar selección
  R->>M: space
  M-->>R: Espacio libre
  loop Por serie apta
    R->>M: preflight
    M->>S: Inspeccionar imágenes
    S-->>M: Estimaciones e incidencias
    M-->>R: Resumen de la serie
  end
  opt Avisos, errores o revisión configurada
    R-->>U: Mostrar revisión
    U->>R: Confirmar series válidas
  end
  loop Por serie confirmada
    R->>M: build
    M->>S: core.build
    loop Por tomo
      S->>F: Preparar JPEG y archivo temporal
      M-->>R: Progreso
      rect rgba(245,107,72,0.15)
      S->>S: Verificar
      end
      alt Verificado
        S->>F: Mover al destino
      else Error o cancelación
        S->>F: Limpiar temporales del tomo
        S-->>M: Devolver resultado parcial y salir
      end
    end
    M-->>R: Tomos completados e incidencia opcional
  end
  R-->>U: Resumen y reintentos
```

La interfaz solicita una construcción por serie y el servicio procesa sus tomos en orden. Ambos formatos comprueban nombres y orden de entradas. La verificación completa añade las siguientes pruebas y comprueba también el formato y la decodificación de los JPEG preparados.

| Formato | Construcción | Verificación completa |
| --- | --- | --- |
| CBZ | `yazl` escribe un ZIP sin volver a comprimir los JPEG. | `yauzl` lee las entradas. Se compara el CRC32 calculado con el declarado y con el del JPEG temporal. |
| CBR | `Rar.exe` recibe una lista ordenada de rutas relativas. | Se obtiene el listado con `lb` y se pide la prueba interna con `t`. |

La comprobación de integridad detecta daños en el proceso. La firma digital de una distribución y la compatibilidad con un lector físico son cuestiones independientes. [ADR-005](adr/005-exportacion.md)

<a name="7"></a>
## 7. Perfil, privacidad y respaldos

```mermaid
flowchart TB
  A{"¿Existe portable.ini?"}
  A -->|No| B["Perfil local"]
  A -->|Sí| C{"¿Se puede escribir?"}
  C -->|Sí| D["Datos"]
  C -->|No| E["Elegir perfil local temporal o solo lectura"]
  B --> F["storage.js"]
  D --> F
  E --> F
  F --> G["Preferencias, rutas y ventana"]
  F --> H["Sesión y decisiones"]
  F --> I["Instantánea del perfil"]
  I --> J["ZIP manual o automático"]
  J --> K["Validar y restaurar"]
  K --> F
  class A,C accent
  class B,D,G,H,J file
  class F,I,K core
  class E ui
  classDef core fill:#3C335E,color:#FFF0D8,stroke:#A35E86
  classDef ui fill:#5C3E71,color:#FFFFFF,stroke:#A35E86
  classDef file fill:#FFF0D8,color:#1F1E39,stroke:#FFB570
  classDef accent fill:#FFB570,color:#1F1E39,stroke:#F56B48
```

[main/data.js](../src/main/data.js) elige el perfil al arrancar. El ZIP funciona sin instalación y utiliza por defecto el perfil local. En modo portable las rutas de la misma unidad se guardan respecto a la carpeta de Tomori. Las rutas de otras unidades permanecen absolutas. Si falla la escritura al iniciar, se puede usar el perfil local en esa ejecución o abrir los datos portables en modo de solo lectura.

| Dato | Persistencia | Respaldo ZIP |
| --- | --- | --- |
| Preferencias, ventana y rutas | Perfil activo según las opciones de guardado | Sí, si se guardaron |
| Sesión y decisiones de limpieza | Perfil, según preferencias | Sí, si se guardaron |
| Originales y portadas externas | Ubicación del usuario | Solo referencias |
| Archivos exportados y papelera | Destino de exportación | No |
| Miniaturas en caché | Memoria del proceso | No |

[storage-mode.js](../src/services/storage-mode.js) respalda el origen y permite abrir un destino existente o trasladar el perfil. Si sustituye datos existentes, los respalda primero. Solo cambia el indicador tras preparar el destino. [backup.js](../src/services/backup.js) limita el contenido sin comprimir a 64 MiB y conserva tres respaldos automáticos por perfil. Los manuales se gestionan por separado. Los ZIP pueden exponer rutas personales sin cifrar. [ADR-004](adr/004-almacenamiento.md)

<a name="8"></a>
## 8. Cancelación y recuperación

Este diagrama resume los estados observables de una serie. El comportamiento se reparte entre la interfaz y los servicios, sin una máquina de estados centralizada.

```mermaid
stateDiagram-v2
  state "Preparación" as Ready
  state "Validación" as Check
  state "Revisión" as Review
  state "Construcción" as Build
  state "Verificación" as Verify
  state "Publicación local" as Save
  state "Interrumpida" as Stop
  state "Completada" as Done
  [*] --> Ready
  Ready --> Check
  Check --> Review : Mostrar resumen
  Check --> Build : Sin revisión
  Review --> Ready : Volver o corregir
  Review --> Build : Confirmar
  Check --> Stop : Cancelar
  Build --> Verify
  Build --> Stop : Error o cancelación
  Verify --> Stop : Error o cancelación
  Verify --> Save : Archivo válido
  Save --> Stop : Error
  Save --> Build : Siguiente tomo
  Save --> Done : Último tomo
  Stop --> Check : Reintentar pendientes
  Stop --> [*]
  Done --> [*]
  classDef stage fill:#3C335E,color:#FFF0D8,stroke:#F56B48
  class Ready,Check,Review,Build,Verify,Save,Stop,Done stage
```

Al cancelar, el proceso principal activa un `AbortController`. Las operaciones que comprueban la señal pueden detenerse en distintos momentos. Una conversión en curso puede terminar antes de que se atienda la cancelación.

Si falla el tomo 2 de 3, el tomo 1 ya publicado permanece en destino. El servicio intenta retirar el directorio temporal y devuelve los tomos terminados. La interfaz ofrece reintentar los tomos 2 y 3 desde el resumen. Continuar con otras series depende de las preferencias. Si falla una sustitución, [output.js](../src/services/output.js) intenta revertir los movimientos y recuperar los archivos respaldados. Un corte de energía o la pérdida del disco pueden impedir esa recuperación.

<a name="9"></a>
## 9. Pruebas, distribución y límites

### Integración continua

Ambos flujos se ejecutan al subir cambios a `main`, al abrir o actualizar una solicitud de cambios hacia esa rama y bajo demanda. Ninguno tiene calendario ni publica versiones.

- [Validación](../.github/workflows/validacion.yml) ejecuta ESLint, Prettier y las pruebas en Windows. Si pasan, otro trabajo empaqueta la aplicación x64 y [comprueba la distribución y el arranque](../scripts/check-package.js) con un perfil temporal. En paralelo, Linux revisa [enlaces locales, imágenes y formularios de incidencias](../scripts/check-docs.js).
- [CodeQL](../.github/workflows/codeql.yml) analiza JavaScript con las consultas de seguridad ampliadas. La insignia indica el estado de la ejecución. Las alertas del código se consultan en Code scanning y las de dependencias en Dependabot.

### Pruebas locales y distribución

- `npm run check` ejecuta ESLint, Prettier en modo de comprobación y las [pruebas de Node.js](../tests) junto con `npm run check:docs`. `npm run test:rar` incorpora el recorrido CBR y requiere WinRAR.
- [package.js](../scripts/package.js) empaqueta Electron para Windows x64. [release.js](../scripts/release.js) prepara el ZIP y `SHA256SUMS.txt` en una carpeta de versión. El ejecutable no lleva firma digital y la publicación es manual.

En la [validación de 1.0.0](validacion-1.0.0.md) se repitió un PNG de 240 × 320 píxeles en un solo tomo CBZ por ejecución. Los tiempos incluyen conversión y verificación completa, sin interfaz de Electron.

| Páginas | 100 | 500 | 1.000 | 5.000 |
| --- | ---: | ---: | ---: | ---: |
| Segundos | 3,57 | 17,99 | 35,47 | 176,06 |

La prueba mide la exportación. La clasificación de páginas distintas puede requerir comparar cada miniatura con todos los grupos anteriores y llegar a un coste cuadrático. El trabajo síncrono del proceso principal y la resolución de las páginas también afectan a la respuesta. Las reglas visuales admiten falsos positivos y negativos. Tomori no infiere la edición original ni descarga portadas. Se probó en Windows 11 x64. Windows 10 y el Nabuk Aurora físico quedaron pendientes de comprobación.

[ Consultar las cinco decisiones de arquitectura ](adr/README.md)
