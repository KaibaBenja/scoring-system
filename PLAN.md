# Plan del Proyecto — Sistema de Puntuación Taekwondo ITF

> Documento maestro de acuerdos funcionales, reglas de competencia, arquitectura técnica y plan de desarrollo por etapas.

---

## 1. Visión general

Aplicación de escritorio pensada para gestionar competencias reales de **Taekwondo ITF por puntos** en red Wi-Fi local **100% sin internet**:

- Un **jefe de mesa** opera la computadora principal (Windows 10/11).
- **3 o 4 jueces** puntúan en tiempo real desde sus propios celulares (Android o iPhone) a través del navegador web, sin instalar ninguna aplicación móvil.
- Una **segunda ventana independiente** proyecta la vista del público en pantalla completa (monitor secundario, TV o proyector).

---

## 2. Arquitectura y tecnología aprobada

- **Framework de escritorio:** **Tauri (v2)** — aplicación liviana de escritorio para Windows (compatible también con macOS/Linux) instalable y ejecutable con doble clic.
- **Interfaz de usuario (ventanas de escritorio y vista móvil):** **React + TypeScript + Vite**.
- **Motor local y servidor Wi-Fi en tiempo real:** **Rust** integrado dentro de Tauri, sirviendo la vista web móvil en red local y sincronizando en vivo (WebSockets) los celulares con ambas ventanas de escritorio sin requerir conexión a internet.
- **Persistencia local:** almacenamiento local en disco del historial de peleas con exportación compatible con Excel (CSV).

---

## 3. Reglas exactas de Taekwondo ITF acordadas

### 3.1. Estructura de la pelea
- **Cantidad de jueces:** configurable en **3 o 4 jueces** antes de iniciar cada pelea.
- **Rounds:** **1 solo round** por pelea, con duración configurable en el menú de armado.
- **Suma de puntos:** el botón `+1` suma **1 punto** por toque en la tarjeta del juez (para técnicas de 2 o 3 puntos el juez pulsa varias veces).
- **Corrección de errores de jueces:** **no existe botón de deshacer ni edición de errores de jueces**. La interfaz móvil se diseña con botones grandes, espaciados y jerarquía visual clara para minimizar toques accidentales.

### 3.2. Advertencias y puntos menos (dos modos seleccionables)
En el menú de configuración de pelea, el jefe de mesa elige antes de iniciar uno de estos dos modos:

1. **Modo "Jueces habilitados para faltas" (6 botones en celular):**
   - Cada juez visualiza los 6 botones (`+1 Azul`, `+1 Rojo`, `Advertencia Azul`, `Advertencia Rojo`, `-1 Azul`, `-1 Rojo`).
   - **Consenso de advertencias (3 segundos):** para registrar 1 advertencia oficial, **al menos 2 jueces distintos** deben marcar la advertencia al mismo competidor dentro de una ventana de **3 segundos** (los toques de un 3.º o 4.º juez en el mismo hecho se absorben para no duplicar).
   - **Consenso de puntos menos (3 segundos):** el botón `-1` de los jueces también requiere **consenso de al menos 2 jueces distintos** dentro de una ventana de **3 segundos** para descontar 1 punto oficial global.
   - **Conversión automática:** al acumular **3 advertencias** oficiales, se descuenta automáticamente **1 punto** (`-1`) de forma global para todas las tarjetas y el contador de advertencias **se reinicia a 0**.
   - **Controles directos del jefe de mesa:** las advertencias y puntos menos que marque el jefe de mesa se suman **de forma directa** (sin esperar consenso) al conteo oficial global que aplica a todos los jueces.
2. **Modo "Solo jefe de mesa" (2 botones en celular):**
   - A los jueces **no les aparecen** los botones de advertencia ni de punto menos; en sus celulares solo se muestran los 2 botones grandes de sumar `+1` (Azul y Rojo).
   - Únicamente el jefe de mesa marca advertencias y puntos menos para Azul y Rojo, aplicándose de forma directa y por igual sobre todas las tarjetas de jueces.
   - Al marcar el jefe de mesa **3 advertencias** a un competidor, se descuenta automáticamente **1 punto** y el contador de advertencias **se reinicia a 0**.

### 3.3. Definición de ganador, empates y cierres anticipados
- **Ganador por mayoría de tarjetas:** cada juez determina ganador a Azul, ganador a Rojo o empate según el puntaje neto de su tarjeta. Gana el competidor que obtenga mayoría de tarjetas a favor (tanto con 3 como con 4 jueces).
- **Empate general:** si al finalizar el tiempo hay empate en tarjetas (por ejemplo, `1-1-1` con 3 jueces, o `2-2` / `1-1-2` con 4 jueces), el **jefe de mesa puede crear un round de desempate** (con duración configurable).
  - Los puntajes y advertencias del round de desempate **arrancan en 0 a 0** para definir la igualdad, conservando en el historial el registro completo de la pelea.
- **Descalificaciones y cierres anticipados:** siempre **manuales** por el jefe de mesa (descalificación, KO, abandono o lesión).

---

## 4. Operación en vivo en torneo real

- **Red Wi-Fi local sin internet:** el servidor corre en la propia computadora de mesa.
- **Conexión de jueces:** la ventana del jefe de mesa muestra un **código QR** y una **dirección corta local de respaldo**. Al abrirla en el navegador del celular (Android o iPhone), el juez elige su puesto (`Juez 1` a `Juez 3` o `Juez 4`).
- **Indicador de disponibilidad:** la ventana del jefe de mesa muestra el estado en vivo de cada juez e indica con claridad cuándo están **todos conectados** para habilitar el inicio de la pelea.
- **Estabilidad y reconexión:**
  - Prevención de apagado de pantalla en el celular mientras puntúa (cuando el navegador lo soporte).
  - Reconexión automática al mismo número de juez conservando todos los puntos ya marcados.
  - Alerta visual inmediata en la ventana del jefe de mesa si algún juez pierde conexión.
- **Bloqueo por estado del reloj:**
  - Los botones de los jueces se **bloquean automáticamente** siempre que el reloj no esté corriendo (antes de empezar, en pausa y al finalizar).
  - El jefe de mesa cuenta con un botón para **destrabar manualmente** los celulares durante una pausa si fuera necesario.
- **Controles y sonido en mesa:** iniciar/pausar reloj, **bocina automática al finalizar el tiempo**, controles de advertencia y punto menos para Azul y Rojo, cierre anticipado y creación de desempate.

---

## 5. Pantallas e identidad visual

- **Identidad visual provisoria:** nombre provisorio **"ITF Point System"** y logo provisorio (fáciles de reemplazar), con **tema oscuro** de alto contraste.
- **Pantalla principal al iniciar:**
  - Nombre y logo del sistema.
  - Botón para ir al **Menú de configuración de pelea**.
  - Botón para abrir el **Tutorial paso a paso ilustrado**.
  - Acceso al **Historial de peleas** (habilitado en la Etapa 6).
- **Menú de configuración de pelea:**
  - Duración del round.
  - Nombre o número del competidor **Azul** y competidor **Rojo**.
  - Cantidad de jueces (**3 o 4**).
  - Selector de modalidad de faltas (**Jueces habilitados** vs. **Solo jefe de mesa**).
- **Ventana del jefe de mesa:**
  - QR / enlace local y estado en vivo de los 3 o 4 jueces.
  - Reloj (iniciar/pausar), control de desbloqueo en pausa, botones de advertencias y puntos menos, tarjetas en vivo, cierre anticipado y desempate.
  - Botón para abrir/enviar la ventana del público al monitor secundario y botón **"Preparar siguiente pelea"**.
- **Ventana del público (independiente, pantalla completa):**
  - Protagonismo máximo para **dos tarjetas grandes (una Azul y una Roja)** que ocupan la mayor parte de la pantalla, mostrando en tamaño gigante el **número de jueces a favor** de cada competidor.
  - Información complementaria legible a distancia: reloj, nombres/números de competidores, faltas y el **valor individual de cada juez**.
  - Al terminar la pelea muestra al **ganador** hasta que el jefe de mesa pulse **"Preparar siguiente pelea"**, cambiando entonces al cartel **"Preparando siguiente encuentro"**.
- **Vista móvil de jueces (vertical y horizontal):**
  - Adaptada correctamente a ambas orientaciones.
  - Botones `+1 Azul` y `+1 Rojo` significativamente más grandes y prioritarios que los botones secundarios de advertencia y `-1` (los cuales se ocultan si rige el modo "Solo jefe de mesa").
- **Historial local:**
  - Registro persistente de peleas finalizadas (fecha/hora, competidores, ganador, round de desempate si hubo y detalle por juez) con vista de consulta y exportación (CSV compatible con Excel).

---

## 6. Plan de desarrollo por etapas

| Etapa | Alcance principal | Cómo se comprueba | Estado |
| :--- | :--- | :--- | :--- |
| **Etapa 1** | Base del proyecto Tauri + React, tema oscuro, identidad provisoria, **pantalla principal** y **tutorial ilustrado paso a paso** (+ sistema visual definitivo en `design-system/itf-point-system/MASTER.md`). | Abrir la app de escritorio y navegar entre inicio, tutorial completo y vista preliminar de configuración. | Completada |
| **Etapa 2** | **Menú completo de configuración de pelea** y **motor de reglas ITF** con pruebas automatizadas (suma `+1`, consenso de advertencias y `-1` de 2+ jueces en 3s, 3 advertencias → `-1` con reinicio, modo solo jefe de mesa, mayoría con 3 y 4 jueces, empate, desempate desde 0 y cierres manuales). | Configurar distintos escenarios de pelea y verificar todas las pruebas de cálculo y empates. | Completada |
| **Etapa 3** | **Servidor Wi-Fi local en Rust**, generación de **código QR + enlace corto** y **vista móvil de jueces** (vertical y horizontal, bloqueo automático, reconexión y pantalla despierta). | Conectar celulares reales por Wi-Fi escaneando el QR, rotar pantalla y probar desconexión/reconexión. | Completada |
| **Etapa 4** | **Ventana del jefe de mesa** completa: estado en vivo de jueces, reloj iniciar/pausar con bocina final, destrabe manual en pausa, faltas del jefe de mesa, cierre anticipado y round de desempate. | Ejecutar una pelea completa en vivo entre la computadora y los celulares conectados. | Completada |
| **Etapa 5** | **Ventana del público independiente** (monitor secundario / pantalla completa): tarjetas gigantes Azul y Rojo con jueces a favor, detalle por juez, pantalla de ganador y transición manual a "Preparando siguiente encuentro". | Abrir ambas ventanas en simultáneo (o en dos pantallas) y comprobar sincronización instantánea. | Completada |
| **Etapa 6** | **Historial local de peleas**, exportación compatible con Excel y **empaquetado final de escritorio para Windows** (instalador/ejecutable con doble clic). | Completar varias peleas, revisar/exportar historial y probar la aplicación empaquetada sin consola. | Completada |

---

## 7. Módulo adicional — Torneos y Llaves (v1.1)

### Acuerdos cerrados
- **Dos modalidades de armado:** automático desde **Excel (`.xlsx`) o `.csv`** (Nombre, Edad, Peso, Cinturón, Sexo y Escuela/Dojang) y **creación manual** uno por uno con los datos de la llave.
- **Cinturones y plantillas:** reconocimiento normalizado de cinturones (color o Gup/Dan), agrupación de múltiples cinturones por llave y **plantillas de filtros reutilizables** guardadas en disco.
- **Reglas deportivas:** eliminación simple con **BYEs equilibrados**, separación de compañeros del mismo **Dojang/Escuela** en 1.ª ronda siempre que sea posible, y opción configurable por llave entre **dos terceros puestos (ITF)** o **pelea por 3.º puesto**.
- **Edición completa antes de iniciar:** intercambiar puestos, mover entre llaves, agregar/quitar competidores, reasignar sin categoría y volver a sortear.
- **Integración con Mesa de Control:** lanzar cruces directo a la Mesa de Control (y Pantalla del Público) con **avance automático del ganador** (y perdedor a 3.º puesto si aplica), más **avance manual (W.O.)**.
- **Persistencia e impresión/PDF:** guardado local automático en disco + vista limpia en fondo blanco (A4 horizontal) para imprimir o guardar como PDF.

### Plan por etapas del módulo de Llaves

| Etapa | Alcance principal | Cómo se comprueba | Estado |
| :--- | :--- | :--- | :--- |
| **Etapa L1** | Motor de llaves en Rust, lectura de **`.xlsx` y `.csv`** (+ planilla modelo), **plantillas de filtros reutilizables**, generación automática con BYEs y separación por Dojang + pruebas unitarias. | Importar un Excel/CSV con filtros guardados y verificar llaves armadas y competidores sin asignar. | Completada |
| **Etapa L2** | **Creación manual de llaves**, **árbol visual gráfico** de eliminación (incluyendo 3.º puesto opcional y podio) y **edición libre** (intercambiar, mover entre llaves, agregar/quitar, re-sortear). | Crear una llave manual, editar cruces en una llave automática y verificar persistencia al reiniciar. | Completada |
| **Etapa L3** | **Integración en vivo con Mesa de Control y Pantalla del Público**: lanzar combates desde la llave, avance automático del ganador y avance manual (W.O.). | Jugar una pelea desde una llave y comprobar que el ganador avanza solo hasta el podio. | Completada |
| **Etapa L4** | **Vista de impresión / exportación PDF** (A4 fondo blanco, llave individual o torneo completo), actualización de documentación y nuevo empaquetado Windows (`v1.1.0`). | Generar vista previa / PDF de llaves y probar el instalador actualizado. | Completada |
