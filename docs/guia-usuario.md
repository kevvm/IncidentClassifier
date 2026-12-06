# Guía de uso para supervisores de planta

Esta guía explica cómo reportar una falla y dar seguimiento a las incidencias en el **Panel de Incidencias**. No necesitas conocimientos técnicos: si sabes describir una falla por radio, sabes usar el sistema.

---

## 1. Entrar al panel

1. Abre el navegador (Chrome, Edge o el del celular).
2. Escribe la dirección que te dio el área de sistemas, por ejemplo `http://localhost:3000`.
3. Verás el panel con cuatro tarjetas arriba, el formulario de reporte y la lista de incidencias.

> **Punto verde arriba a la derecha** = el panel está conectado y actualizado.
> **Punto rojo** = no hay conexión con el servidor. Avisa a sistemas y reporta la falla por radio mientras tanto.

---

## 2. Reportar una falla

1. En el recuadro **"Nuevo reporte de falla"**, escribe lo que está pasando **con tus propias palabras**.
2. Presiona **"Clasificar con IA"** o usa el atajo **Ctrl + Enter**.
3. Espera unos segundos. Debajo del botón aparecerá la incidencia ya clasificada, con su número (por ejemplo **#0012**), la severidad y la acción recomendada.

### ¿Qué escribir para que el reporte salga bien?

Incluye, si los sabes, estos cuatro datos:

| Dato | Ejemplo |
| --- | --- |
| **Línea** | "línea 2" |
| **Máquina o equipo** | "la llenadora", "la banda de salida" |
| **Qué notas** | "huele a quemado", "ruido metálico", "salta el térmico" |
| **¿La producción está parada?** | "se paró todo" o "sigue trabajando pero lento" |

**Reporte completo:**
> "La llenadora de la línea 2 se paró, huele a quemado en el motor principal y salta el térmico."

**Reporte incompleto (evítalo):**
> "Falla en máquina."

No te preocupes por la ortografía ni por usar palabras técnicas. El sistema entiende el lenguaje del piso.

> **Importante:** si hay una persona lesionada o riesgo de incendio, **primero atiende la emergencia y sigue el protocolo de seguridad de la planta.** El reporte se hace después.

---

## 3. Entender la clasificación

El sistema asigna automáticamente una **severidad** a cada reporte:

| Severidad | Color | Qué significa |
| --- | --- | --- |
| **Crítica** | 🔴 Rojo | Riesgo para personas o paro total. Atención inmediata. |
| **Alta** | 🟠 Naranja | Afecta la producción de forma importante. Atender en el turno. |
| **Media** | 🟡 Amarillo | Problema que conviene corregir pronto, sin detener la línea. |
| **Baja** | 🟢 Verde | Detalle menor o tarea de rutina. |

Si la producción está parada, la incidencia muestra además una etiqueta roja **LÍNEA DETENIDA** que parpadea.

La clasificación es una **sugerencia**. Si crees que la severidad no es correcta, coméntalo con tu jefe de mantenimiento: tu criterio en piso siempre tiene prioridad.

---

## 4. Leer las tarjetas de arriba

| Tarjeta | Qué te dice |
| --- | --- |
| **Incidencias abiertas** | Cuántas fallas siguen sin resolverse. |
| **Paros de línea activos** | Cuántas líneas están detenidas ahora. Se pone **roja** si hay alguna. |
| **Críticas sin resolver** | Fallas críticas pendientes. Se pone **roja** si hay alguna. |
| **Latencia IA promedio** | Cuánto tarda el sistema en clasificar un reporte. Es un dato para sistemas, puedes ignorarlo. |

El panel se actualiza solo cada 30 segundos. También puedes presionar **"Actualizar"** cuando quieras.

---

## 5. Revisar las incidencias registradas

La lista **"Gestiones registradas"** muestra primero las más graves.

- **Ver el detalle:** haz clic en cualquier incidencia para ver el reporte original y la **acción sugerida** para el técnico. Vuelve a hacer clic para cerrarlo.
- **Buscar:** escribe en el buscador el nombre de un equipo, una palabra del reporte o el número de incidencia (por ejemplo `#0012` o `#12`).
- **Filtrar:**
  - Por **estado**: por ejemplo, "Abiertas (sin resolver)".
  - Por **línea** de producción.
  - Por **severidad**: botones Crítica, Alta, Media y Baja.
  - **Solo paros**: muestra únicamente las que detuvieron la línea.

---

## 6. Dar seguimiento: cambiar el estado

Cada incidencia tiene un selector de estado a la derecha:

| Estado | Cuándo usarlo |
| --- | --- |
| **Pendiente** | Recién reportada, nadie la está atendiendo todavía. |
| **En revisión** | Un técnico ya está trabajando en ella. |
| **Resuelta** | La falla quedó corregida y el equipo opera normal. |

Al cambiar el estado aparece un aviso de confirmación abajo a la derecha. Las incidencias resueltas se ven más claras para que no distraigan, pero no se borran: quedan como historial.

---

## 7. Si algo sale mal

| Situación | Qué hacer |
| --- | --- |
| Aparece un aviso rojo: *"No se pudo procesar el reporte con la IA"* | Espera un minuto e inténtalo de nuevo. Tu texto no se pierde. Si se repite, avisa a sistemas. |
| El punto de arriba está en rojo: *"Sin conexión con el servidor"* | Revisa tu conexión a la red de la planta y avisa a sistemas. |
| La incidencia no aparece en la lista | Presiona **"Actualizar"** y revisa que no tengas filtros activos. |
| La severidad asignada no parece correcta | Atiende según tu criterio y repórtalo a tu jefe de mantenimiento. |

---

## Resumen rápido

1. **Escribe** la falla como la dirías por radio: línea, equipo, qué notas y si está parada.
2. **Presiona** "Clasificar con IA".
3. **Revisa** la severidad y la acción sugerida.
4. **Actualiza el estado** conforme avanza la atención: Pendiente → En revisión → Resuelta.
