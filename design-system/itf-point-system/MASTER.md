# Design System Master — ITF Point System

> Fuente de verdad visual generada siguiendo la skill `ui-ux-pro-max` (estilos *Dark Mode OLED*, *Real-Time Monitoring*, *Swiss Grid* y *Accessible High Contrast*), diseñada 100% offline para torneos reales de Taekwondo ITF.

---

## 1. Dirección estética y principios

- **Concepto visual:** *Arena Tactical Scoreboard* — estética oscura de alto contraste tipo tablero oficial de campeonato, sin adornos distractivos ni transparencias borrosas que reduzcan legibilidad en proyectores o salones muy iluminados.
- **100% Offline:** cero dependencias de Google Fonts, CDNs externos o íconos remotos. Todas las tipografías son locales del sistema y todos los íconos son SVG vectoriales compilados dentro de la aplicación (`lucide-react` con `strokeWidth={1.85}`).
- **Legibilidad a distancia:** máxima diferenciación cromática entre **Chong (Azul)** y **Hong (Rojo)** usando rojo carmesí puro (sin deriva violácea/magenta) y azul cobalto intenso, siempre con texto blanco puro `#FFFFFF` en tarjetas sólidas (`>= 5.3:1` de contraste).
- **Seguridad operativa en vivo:** estados presionados estables (sin saltos de layout), `touch-action: manipulation` en botones táctiles, soporte de `prefers-reduced-motion`, foco visible por teclado y separación clara entre botones primarios (`+1`) y secundarios (faltas).

---

## 2. Tokens de color (CSS-first `@theme` en `src/index.css`)

### Superficies y estructura (Tema oscuro OLED)
| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--color-canvas` | `#060911` | Fondo principal de ventanas y proyector |
| `--color-surface` | `#0D1422` | Paneles, tarjetas principales y barras |
| `--color-elevated` | `#141E32` | Bloques internos, inputs, tarjetas de juez |
| `--color-interactive` | `#1B2842` | Estados hover / seleccionados neutros |
| `--color-border-subtle` | `#1E2C45` | Divisores y bordes de paneles |
| `--color-border-strong` | `#32466B` | Bordes activos, hover y foco estructural |

### Texto y contraste (WCAG AA >= 4.5:1 en tema oscuro)
| Token | Valor | Contraste sobre `#0D1422` | Uso |
| :--- | :--- | :--- | :--- |
| `--color-ink-primary` | `#F8FAFC` | `17.2:1` | Títulos, números, texto principal |
| `--color-ink-secondary` | `#CBD5E1` | `12.0:1` | Descripciones y etiquetas destacadas |
| `--color-ink-muted` | `#94A3B8` | `6.1:1` | Metadatos, subtítulos, ayudas (nunca usar tonos más oscuros para texto legible) |

### Competidores (Chong Azul vs. Hong Rojo)
| Token | Valor | Contraste con `#FFFFFF` | Uso |
| :--- | :--- | :--- | :--- |
| `--color-chong` | `#1D5CE6` | `5.6:1` (AA / AAA grande) | Tarjeta y botón principal Azul |
| `--color-chong-bright` | `#3B82F6` | — | Borde activo, acento luminoso Azul |
| `--color-chong-deep` | `#133B99` | `9.8:1` | Base de gradiente / estado presionado Azul |
| `--color-chong-ink` | `#93C5FD` | `9.4:1` sobre `#0D1422` | Texto e íconos Azul sobre fondo oscuro |
| `--color-chong-tint` | `rgba(29, 92, 230, 0.16)` | — | Fondo suave de tarjeta Azul en mesa |
| `--color-hong` | `#D61F26` | `5.3:1` (AA / AAA grande) | Tarjeta y botón principal Rojo |
| `--color-hong-bright` | `#EF4444` | — | Borde activo, acento luminoso Rojo |
| `--color-hong-deep` | `#991318` | `8.9:1` | Base de gradiente / estado presionado Rojo |
| `--color-hong-ink` | `#FCA5A5` | `9.2:1` sobre `#0D1422` | Texto e íconos Rojo sobre fondo oscuro |
| `--color-hong-tint` | `rgba(214, 31, 38, 0.16)` | — | Fondo suave de tarjeta Rojo en mesa |

### Estados operativos del torneo
| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--color-ready` / `--color-ready-ink` | `#10B981` / `#6EE7B7` | Jueces conectados, pelea lista/en curso |
| `--color-warning` / `--color-warning-ink` | `#F59E0B` / `#FCD34D` | Advertencias ITF, pausas, avisos |
| `--color-alert` / `--color-alert-ink` | `#F97316` / `#FDBA74` | Juez desconectado, cierre anticipado |

---

## 3. Tipografía (100% local offline)

- **Display y Marcadores (`--font-display`):**  
  `"Bahnschrift", "DIN Alternate", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`  
  *Por qué:* `Bahnschrift` (estándar DIN alemán) viene preinstalada en Windows 10 y 11, ofrece presencia deportiva/de campeonato en títulos y números gigantes de marcador, y funciona 100% sin internet.
- **Interfaz y lectura (`--font-sans`):**  
  `"Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, "Roboto", system-ui, sans-serif`  
  *Por qué:* máxima claridad en controles de mesa, tutoriales y celulares Android/iOS.
- **Relojes, IPs y códigos (`--font-mono`):**  
  `"Cascadia Mono", "Consolas", "SF Mono", "Roboto Mono", ui-monospace, monospace`  
  Siempre acompañado de `font-variant-numeric: tabular-nums` para evitar saltos horizontales al actualizar segundos o puntos.

---

## 4. Espaciado, radios, íconos e interacción

- **Ritmo de espaciado:** múltiplos de **4 px / 8 px** (`gap-2`, `gap-3`, `gap-4`, `gap-6`, `p-4`, `p-6`, `p-8`).
- **Radios consistentes:** botones/inputs `10px–12px` (`rounded-xl`), tarjetas `16px` (`rounded-2xl`), badges `9999px` (`rounded-full`).
- **Íconos vectoriales:** exclusivamente `lucide-react` (bundle local SVG) con `strokeWidth={1.85}`, tamaños estandarizados (`16px`, `20px`, `24px`) y `aria-hidden="true"` en todo ícono decorativo junto a texto. Prohibido usar emojis como íconos estructurales.
- **Objetivos táctiles y foco:**
  - Botones de escritorio: altura mínima `40px–44px`.
  - Botones móviles (jueces): mínimo `48px` en faltas y **gran superficie prioritaria** en `+1 Azul` y `+1 Rojo` con separación mínima de `10px–12px`.
  - Todos los controles interactivos usan `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chong-bright focus-visible:ring-offset-2 focus-visible:ring-offset-canvas`.
  - Transiciones rápidas y sobrias (`150ms–200ms`), anuladas automáticamente bajo `@media (prefers-reduced-motion: reduce)`.

---

## 5. Reglas por pantalla (para Etapas 1 a 6)

1. **Pantalla Principal y Tutorial (Etapa 1):** cabecera con barra superior dividida Chong/Hong de `3px`, tarjetas de acción de alto contraste con numeración táctica (`01`, `02`, `03`), tutorial en 4 pasos con diagramas fieles al tablero real y simulador interactivo móvil.
2. **Configuración y Mesa de Control (Etapas 2 y 4):** jerarquía de datos clara (conectividad de jueces arriba, reloj central prominente, controles Azul a la izquierda y Rojo a la derecha, separación visual respecto a cierres manuales).
3. **Vista Móvil de Jueces (Etapa 3):** `touch-action: manipulation`, prevención de zoom/selección de texto (`select-none`), contraste sólido `#1D5CE6` vs `#D61F26`, bloqueo visual inequívoco cuando el reloj está detenido.
4. **Ventana del Público (Etapa 5):** fondo `#060911` OLED, **dos tarjetas gigantes Azul y Rojo** ocupando ~65–70% del área útil con el número de jueces a favor en `--font-display` extragrande, y franja inferior limpia con las tarjetas individuales de cada juez.
