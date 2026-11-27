# ITF Point System

Aplicación de escritorio liviana para gestionar competencias reales de **Taekwondo ITF por puntos** en red Wi-Fi local **100% sin internet**:

- Un **jefe de mesa** opera la consola principal en una computadora con Windows.
- **3 o 4 jueces** puntúan en tiempo real desde sus propios celulares (Android o iPhone) abriendo un código QR en el navegador, sin instalar ninguna aplicación móvil.
- Una **segunda ventana independiente** proyecta el marcador oficial en pantalla completa (monitor secundario, TV o proyector).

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

### Operación en torneo real (100% offline)
- **Servidor Wi-Fi local embebido en Rust:** funciona sin internet en un router local o zona Wi-Fi de la notebook.
- **Código QR + dirección local de respaldo:** selector de interfaz de red en caso de tener múltiples adaptadores e indicador en vivo de cuándo están todos los jueces conectados.
- **Vista móvil vertical y horizontal:** interfaz de alto contraste (`Chong` Azul vs. `Hong` Rojo) con botones `+1` prioritarios, bloqueo automático cuando el reloj está detenido o en pausa (con destrabe manual en pausa desde la mesa), intento de pantalla despierta (*Wake Lock*) y **reconexión automática** conservando puesto y puntos.
- **Reloj autoritativo y bocina final:** cronómetro con precisión de milisegundos en Rust, atajo con barra espaciadora y bocina de fin de round sintetizada 100% offline.
- **Ventana del público independiente:** detección automática de monitor secundario en pantalla completa, protagonismo de **dos tarjetas gigantes Azul y Rojo con la cantidad de jueces a favor**, detalle individual por juez, pantalla de ganador y transición manual a **«Preparando siguiente encuentro»**.
- **Historial local y exportación para Excel:** guarda automáticamente cada pelea finalizada en disco, agrupa rounds con desempate en un mismo registro y exporta a `.csv` (UTF-8 con BOM y separador `;`) listo para abrir en Excel.

---

## Tecnologías utilizadas

- **Aplicación de escritorio y backend local:** [Tauri v2](https://v2.tauri.app/) + **Rust** (`axum` para servidor HTTP/WebSocket local, `qrcode` para generación QR SVG offline, `local-ip-address`).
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

# 3. Ejecutar pruebas automatizadas del motor de reglas ITF y del historial
cargo test --manifest-path src-tauri/Cargo.toml

# 4. Compilar aplicación e instaladores finales para Windows (.exe y .msi)
npm run tauri build
```

Los instaladores generados quedan en:
- `src-tauri/target/release/bundle/nsis/ITF Point System_1.0.0_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/ITF Point System_1.0.0_x64_en-US.msi`
- Ejecutable portable: `src-tauri/target/release/itf-point-system.exe`

---

## Guía rápida de uso en torneo

1. Conectá la computadora de mesa y los celulares de los jueces a la **misma red Wi-Fi** (no hace falta acceso a internet).
2. La primera vez que abras la app en Windows, aceptá el aviso del **Firewall de Windows** para permitir conexiones entrantes en la red local.
3. Si conectás un monitor secundario, TV o proyector, tocá **Abrir Pantalla Público** para proyectarlo automáticamente en pantalla completa.
4. Entrá a **Configurar Pelea**, cargá los competidores, duración, cantidad de jueces (3 o 4) y modalidad de faltas.
5. Pedí a los jueces que escaneen el **código QR** con su celular y seleccionen su puesto (`Juez 1` a `3/4`).
6. Cuando el panel marque **Todos conectados**, iniciá el combate con **Iniciar Pelea** (o con la **Barra espaciadora**).
7. Al finalizar, los resultados quedan guardados en **Historial de Peleas**, desde donde podés consultarlos o exportarlos a Excel (`.csv`).

---

## Estructura del proyecto

```text
├── PLAN.md                              # Acuerdos funcionales, reglas ITF y plan de 6 etapas
├── design-system/
│   └── itf-point-system/MASTER.md       # Sistema de diseño oscuro de alto contraste
├── src/                                 # Interfaz React + TypeScript (Jefe de mesa y Público)
│   ├── components/                      # Logo, panel QR/jueces, botón pantalla público
│   ├── pages/                           # Inicio, Tutorial, Configuración, Mesa, Público, Historial
│   ├── types/                           # Tipos compartidos con el backend Rust
│   └── utils/                           # Generador de bocina offline (Web Audio API)
└── src-tauri/                           # Motor Rust + Tauri v2
    └── src/
        ├── rules.rs                     # Motor autoritativo de reglas ITF y reloj (con tests)
        ├── server.rs                    # Servidor Wi-Fi local HTTP/WebSocket y QR
        ├── history.rs                   # Persistencia local y exportación CSV para Excel
        ├── judge_mobile.html            # Vista móvil embebida 100% offline
        └── lib.rs                       # Comandos Tauri y gestión de ventanas
```
