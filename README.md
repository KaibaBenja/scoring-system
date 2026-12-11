# ITF Point System

Aplicación de escritorio liviana para gestionar competencias reales de **Taekwondo ITF por puntos** y **llaves de torneos** en red Wi-Fi local **100% sin internet**:

- Un **jefe de mesa** opera la consola principal en una computadora con Windows.
- **3 o 4 jueces** puntúan en tiempo real desde sus propios celulares (Android o iPhone) abriendo un código QR en el navegador, sin instalar ninguna aplicación móvil.
- Una **segunda ventana independiente** proyecta el marcador oficial en pantalla completa (monitor secundario, TV o proyector).
- Incluye un módulo completo de **Torneos y Llaves** con importación desde Excel/CSV, armado manual, avance automático del ganador e impresión A4 / PDF.

---

## Características principales

### Reglas de Taekwondo ITF integradas
- **Modalidad de 3 o 4 jueces:** cada juez lleva su tarjeta individual; gana el competidor con mayoría de tarjetas a favor.
- **Suma de puntos (`+1`):** los botones principales de cada celular suman de a 1 punto en la tarjeta de ese juez (sin botón de deshacer ni edición manual).
- **Dos modos de faltas configurables antes de cada pelea:**
  1. **Jueces habilitados (6 botones en celular):** los jueces pueden marcar advertencias y puntos menos (`−1`), aplicando un **sistema de consenso de al menos 2 jueces distintos dentro de una ventana de 3 segundos** (absorbiendo toques de un 3.º/4.º juez en el mismo hecho para no duplicar). El jefe de mesa también puede aplicar advertencias y `−1` de forma directa a todas las tarjetas.
  2. **Solo jefe de mesa (2 botones en celular):** los botones de advertencia y `−1` desaparecen de los celulares (los jueces solo ven `+1 Azul` y `+1 Rojo`) y únicamente el jefe de mesa carga las faltas globales.
- **Conversión automática:** cada **3 advertencias oficiales** se descuenta automáticamente **1 punto (`−1`)** en todas las tarjetas y el contador de advertencias se reinicia a `0`.
- **Empates y desempate:** ante empate general al terminar el round, el jefe de mesa puede crear un **round de desempate** desde `0 a 0` conservando el registro del round previo.
- **Cierres anticipados manuales:** soporte para Descalificación (DQ), KO y Abandono / Lesión desde la mesa.

### Módulo de Torneos y Llaves (v1.1)
- **Armado automático desde Excel (`.xlsx`, `.xls`, `.ods`) o `.csv`:** lee Nombre, Edad, Peso, Cinturón (colores en español o Gup/Dan), Sexo y Escuela/Dojang. Incluye un archivo de ejemplo listo para probar ([ejemplo-competidores-itf.xlsx](ejemplo-competidores-itf.xlsx)) y botón para exportar una planilla modelo.
- **Plantillas de filtros reutilizables:** creá y guardá categorías personalizadas (rangos de edad y peso abiertos o cerrados, múltiples cinturones, sexo y opción de 3.º puesto) para reutilizarlas en futuros torneos.
- **Armado manual de llaves:** creá torneos y llaves uno por uno con su información personalizada y cargá competidores manualmente.
- **Reglas deportivas y edición libre:** eliminación simple con **BYEs equilibrados**, separación de compañeros del mismo **Dojang/Escuela** en 1.ª ronda, **3.º puesto opcional** vs. **dos terceros puestos estándar ITF**, intercambio de puestos en el árbol, movimiento entre llaves y asignación rápida de competidores sin categoría.
- **Integración en vivo con la Mesa de Control y Pantalla del Público:** lanzá cualquier cruce listo directo a la Mesa de Control (mostrando la categoría y ronda en Mesa y Público) con **avance automático del ganador** (y bajada del perdedor al cruce por 3.º puesto si aplica), además de **avance manual (W.O.)**.
- **Impresión y exportación a PDF (A4 horizontal en fondo blanco):** vista previa limpia para imprimir una llave individual o el torneo completo (1 llave por hoja) en impresora o *Guardar como PDF*, más exportación a HTML imprimible 100% offline.

### Operación en torneo real (100% offline)
- **Servidor Wi-Fi local embebido en Rust:** funciona sin internet en un router local o zona Wi-Fi de la notebook.
- **Código QR + dirección local de respaldo:** selector de interfaz de red e indicador en vivo de cuándo están todos los jueces conectados.
- **Vista móvil vertical y horizontal:** interfaz de alto contraste (`Chong` Azul vs. `Hong` Rojo) con botones `+1` prioritarios, bloqueo automático cuando el reloj está detenido o en pausa (con destrabe manual en pausa desde la mesa), intento de pantalla despierta (*Wake Lock*) y **reconexión automática** conservando puesto y puntos.
- **Reloj autoritativo y bocina final:** cronómetro con precisión de milisegundos en Rust, atajo con barra espaciadora y bocina de fin de round sintetizada 100% offline.
- **Ventana del público independiente:** detección automática de monitor secundario en pantalla completa, protagonismo de **dos tarjetas gigantes Azul y Rojo con la cantidad de jueces a favor**, detalle individual por juez, pantalla de ganador y transición manual a **«Preparando siguiente encuentro»**.
- **Historial local y exportación para Excel:** guarda automáticamente cada pelea finalizada en disco y exporta a `.csv` (UTF-8 con BOM y separador `;`).

---

## Tecnologías utilizadas

- **Aplicación de escritorio y backend local:** [Tauri v2](https://v2.tauri.app/) + **Rust** (`axum` para servidor HTTP/WebSocket local, `calamine` para lectura nativa de Excel, `qrcode` para generación QR SVG offline, `local-ip-address`).
- **Interfaz de escritorio:** **React 19 + TypeScript + Vite + Tailwind CSS v4** (tipografías y SVG 100% locales sin dependencias externas).
- **Vista móvil de jueces:** HTML/CSS/JS embebido en el binario sin recursos externos.

---

## Requisitos para desarrollo

- [Node.js](https://nodejs.org/) (v20 o superior)
- [Rust y Cargo](https://rustup.rs/) (con herramientas de compilación MSVC en Windows)
- WebView2 Runtime (incluido por defecto en Windows 10/11)

## Comandos principales

```powershell
# 1. Instalar dependencias de frontend
npm install

# 2. Ejecutar la aplicación en modo desarrollo
npm run tauri dev

# 3. Ejecutar pruebas automatizadas del motor ITF, historial y llaves
cargo test --lib --manifest-path src-tauri/Cargo.toml

# 4. Compilar aplicación e instaladores finales para Windows (.exe y .msi)
npm run tauri build
```

Los instaladores generados quedan en:
- `src-tauri/target/release/bundle/nsis/ITF Point System_1.1.0_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/ITF Point System_1.1.0_x64_en-US.msi`
- Ejecutable portable: `src-tauri/target/release/itf-point-system.exe`

---

## Estructura del proyecto

```text
├── PLAN.md                              # Acuerdos funcionales, reglas ITF y plan completo
├── ejemplo-competidores-itf.xlsx        # Planilla Excel de ejemplo para importar llaves
├── design-system/
│   └── itf-point-system/MASTER.md       # Sistema de diseño oscuro de alto contraste
├── src/                                 # Interfaz React + TypeScript (Jefe de mesa y Público)
│   ├── components/                      # Logo, QR/jueces, árbol de llaves, modales, vista A4 PDF
│   ├── pages/                           # Inicio, Tutorial, Configuración, Mesa, Público, Historial, Torneos
│   ├── types/                           # Tipos compartidos con el backend Rust
│   └── utils/                           # Generador de bocina offline (Web Audio API)
└── src-tauri/                           # Motor Rust + Tauri v2
    └── src/
        ├── rules.rs                     # Motor autoritativo de reglas ITF y reloj (con tests)
        ├── brackets.rs                  # Lector Excel/CSV, filtros, llaves, avance y vista imprimible
        ├── server.rs                    # Servidor Wi-Fi local HTTP/WebSocket y QR
        ├── history.rs                   # Persistencia local y exportación CSV para Excel
        ├── judge_mobile.html            # Vista móvil embebida 100% offline
        └── lib.rs                       # Comandos Tauri y gestión de ventanas
```
