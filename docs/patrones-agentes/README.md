# Agentes Claude: 8 patrones

Guía de agentes con Claude, basada en la documentación de Anthropic (*Building effective agents*).
Cada ficha sigue el mismo esquema: qué es, cómo funciona, cuándo usarlo o evitarlo, para qué sirve, regla de oro y un prompt para probarlo.

Las fichas originales están en [`img/`](img/). El texto de abajo incluye algunas correcciones respecto a ellas (ver [Cambios respecto a las fichas](#cambios-respecto-a-las-fichas)).

| # | Patrón | Idea en una línea | Modelos |
|---|--------|-------------------|---------|
| 01 | [Agente único](#01-agente-único) | Empieza por lo simple | Sonnet 5.5 (+ Opus 5.5 para planificar) |
| 02 | [Encadenamiento de prompts](#02-encadenamiento-de-prompts) | Un pipeline fijo, una llamada por etapa | Sonnet 5.5 |
| 03 | [Enrutamiento](#03-enrutamiento) | Clasifica y envía al sitio correcto | Haiku 5.5 + Sonnet 5.5 |
| 04 | [Paralelización](#04-paralelización) | Reparte, ejecuta a la vez, fusiona una vez | Sonnet 5.5 |
| 05 | [Orquestador](#05-orquestador) | Un planificador lanza workers y una fusión los une | Opus 5.5 + Sonnet 5.5 |
| 06 | [Evaluador-optimizador](#06-evaluador-optimizador) | Genera, critica, corrige, repite | Sonnet 5.5 + Opus 5.5 |
| 07 | [El harness](#07-el-harness) | Envuelve el modelo: herramientas, contexto, hooks | Cualquiera |
| 08 | [Evals](#08-evals) | Puntúa cada cambio, quédate con lo que gana | Independiente del modelo |

---

## 01. Agente único

**Empieza por lo simple. La mayoría de agentes se quedan aquí.**

Un modelo, unas pocas herramientas y un system prompt completo resuelven la petición por sí solos. El modelo planifica los pasos y elige las herramientas. El consejo de Anthropic es empezar por la solución más simple que funcione, que muchas veces es una sola llamada bien hecha, y añadir agentes solo cuando un único prompt ya no pueda con el trabajo.

`Entrada → Agente + herramientas (pensar, actuar, observar) → Salida`

- **El agente** (Sonnet 5.5): programación diaria y flujos agénticos. La opción por defecto para un solo bucle.
- **Planificador bajo demanda** (Opus 5.5): añádelo solo cuando el plan no quepa en un prompt y los pasos dejen de ser obvios.

**Cómo funciona**
1. Un prompt define la tarea, las reglas y las herramientas.
2. El modelo itera: pensamiento, acción, observación.
3. Se detiene en una respuesta final o en un límite de pasos.

| Úsalo cuando | Evítalo cuando |
|---|---|
| la tarea necesita pocas herramientas | los pasos nunca cambian de orden |
| un trabajo claro y acotado | tipos de entrada distintos |
| los pasos se deciden sobre la marcha | hacen falta varios especialistas |

**Sirve para:** agente de soporte (consulta un pedido y responde) · asistente de investigación (llama a dos APIs y resume) · preguntas sobre datos (convierte una pregunta en SQL) · planificador de rutas (replanifica tras cada paso, ReAct).

> **Regla de oro.** Devuelve los resultados de las herramientas como bloques `tool_result` enlazados a su `tool_use_id`, no como texto plano. Da forma a la respuesta con un esquema y mantén el bucle acotado.

```text
Eres un agente de soporte. Herramientas: get_order, refund. Piensa, actúa,
observa. Para al tener respuesta o a los 8 pasos.
```

---

## 02. Encadenamiento de prompts

**Un pipeline fijo, una llamada por etapa.**

Pasos especializados se ejecutan en un orden lineal y fijo, y la salida de cada paso es la entrada del siguiente. Ningún modelo decide el orden: el pipeline es tuyo. Una comprobación entre etapas detecta fallos antes de que se acumulen.

`Entrada → Paso 1 → ¿? → Paso 2 → Salida`

- **Cada etapa** (Sonnet 5.5): un trabajo concreto por llamada, con entrada y salida estructuradas.
- **La compuerta** (Sonnet 5.5 o código): una comprobación barata entre etapas que corta pronto una ejecución mala.

**Cómo funciona**
1. Cada etapa hace un trabajo y devuelve JSON.
2. Una comprobación entre etapas detecta fallos.
3. La última etapa redacta el resultado.

| Úsalo cuando | Evítalo cuando |
|---|---|
| los pasos nunca cambian de orden | algunas entradas se saltan etapas |
| cada etapa tiene E/S clara | es una tarea de una sola llamada |
| la calidad importa más que la latencia | el camino depende de la entrada |

**Sirve para:** ETL de documentos (extraer, limpiar, cargar) · contenido (transcribir, resumir, traducir) · cumplimiento (controles siempre en el mismo orden) · informes (obtener datos, validar, redactar).

> **Regla de oro.** Si el orden es fijo, ponlo en el código. No hagas que el modelo replanifique en cada ejecución; gasta tokens en el trabajo, no en volver a decidir el camino.

```text
Etapa 1: extrae los campos en JSON. Etapa 2: valida. Etapa 3: redacta el
informe con los campos validados.
```

---

## 03. Enrutamiento

**Clasifica y envía al sitio correcto.**

Un clasificador barato lee la entrada y la envía a un prompt especializado, o a un modelo más barato cuando el trabajo es fácil. Un carril por clase mantiene cada prompt preciso y la factura baja.

`Entrada → Router → {prompt A | prompt B | modelo barato} → Salida`

- **El router** (Haiku 5.5): clasifica la petición en una llamada rápida y barata.
- **Los carriles** (Sonnet 5.5): un prompt o modelo especializado por clase, sin nada compartido.

**Cómo funciona**
1. Haiku clasifica la petición en una llamada.
2. Cada clase va a su propio prompt o modelo.
3. Las entradas fáciles toman el camino barato.

| Úsalo cuando | Evítalo cuando |
|---|---|
| hay tipos de entrada distintos | todas las entradas siguen un camino |
| el coste importa en trabajo fácil | las clases se solapan mucho |
| las clases están bien separadas | un prompt lo resuelve todo |

**Sirve para:** triaje de soporte (facturación vs bug vs ventas) · respuestas por niveles (lo fácil a Haiku, lo difícil a Opus) · moderación (por nivel de riesgo) · idioma (detectar y enviar al prompt correcto).

> **Regla de oro.** Deja que Haiku elija el carril. Gasta Opus solo en las entradas que de verdad lo necesitan y registra la clase para poder ajustar el reparto después.

```text
Clasifica: {facturación, bug, ventas, otro}. Solo una palabra. Después envía
la petición al prompt o modelo que corresponda.
```

---

## 04. Paralelización

**Reparte, ejecuta a la vez, fusiona una vez.**

Las subtareas independientes se ejecutan al mismo tiempo, no una tras otra. Un paso final fusiona sus salidas, o la misma tarea se ejecuta varias veces y las respuestas votan. Baja la latencia; sube la factura de tokens.

**Diferencia con el orquestador (05):** aquí las partes se conocen de antemano y las fija tu código; en el orquestador las decide el modelo sobre la marcha.

`Entrada → {worker, worker, worker} → Fusión → Salida`

- **Los workers** (Sonnet 5.5): llamadas independientes que se ejecutan al mismo tiempo.
- **La fusión** (Sonnet 5.5 o código): combina las salidas o toma el voto mayoritario.

**Cómo funciona**
1. Divide en partes que no dependan entre sí.
2. Ejecuta todas las partes a la vez.
3. Fusiona, o ejecuta 3 veces y vota.

| Úsalo cuando | Evítalo cuando |
|---|---|
| las partes son independientes | los pasos dependen de resultados previos |
| la latencia importa | el presupuesto de tokens es justo |
| votar mejora la precisión | las partes comparten estado |

**Sirve para:** revisión de PR (seguridad, estilo y tests a la vez) · guardarraíles (responder y comprobar en paralelo) · búsqueda en abanico (muchas fuentes, una fusión) · autoconsistencia (ejecutar N veces y votar).

> **Regla de oro.** Si las partes no se necesitan entre sí, nunca las ejecutes en serie. Limita el reparto para que una división descontrolada no reviente el presupuesto de tokens.

```text
Revisa este PR en seguridad, estilo y tests. Tres llamadas, en paralelo.
Fusiona los hallazgos en un informe.
```

---

## 05. Orquestador

**Un planificador lanza workers y una fusión los une.**

Opus divide la pregunta en subtareas que no se pueden conocer de antemano y lanza un worker por enfoque, cada uno en su propia ventana de contexto. Un sintetizador fusiona los resúmenes en una sola respuesta.

**Diferencia con la paralelización (04):** aquí el modelo decide en tiempo de ejecución cuántas partes hay y cuáles son.

`Entrada → Orquestador → {worker, worker, worker} → Síntesis → Salida`

- **Orquestador** (Opus 5.5): planifica, divide la pregunta y lanza un worker por enfoque.
- **Workers** (Sonnet 5.5): cada uno toma un enfoque en su propia ventana limpia.

**Cómo funciona**
1. Opus planifica y divide la pregunta.
2. Cada worker recibe un enfoque y su propia ventana.
3. Un sintetizador fusiona los resúmenes.

| Úsalo cuando | Evítalo cuando |
|---|---|
| las subtareas no se conocen de antemano | programación con estado compartido |
| investigación amplia y abierta | el presupuesto de tokens es justo |
| los enfoques son independientes | bastaría con un prompt |

**Sirve para:** investigación profunda (muchas fuentes, un informe) · análisis de mercado (un worker por competidor) · auditorías (un worker por conjunto de reglas) · revisión bibliográfica (dividir por tema y fusionar).

> **Regla de oro.** Los workers devuelven resúmenes, no el contexto en bruto. Solo el plan y la fusión lo ven todo, así cada ventana se mantiene pequeña y barata.

```text
Divide esto en 3-5 enfoques. Lanza un worker por enfoque en su propia ventana.
Fusiona sus resúmenes en una sola respuesta.
```

---

## 06. Evaluador-optimizador

**Genera, critica, corrige, repite.**

Sonnet escribe un borrador, Opus lo puntúa contra un listón claro, y el borrador se corrige y se vuelve a puntuar hasta que aprueba o se alcanza el límite de rondas. La calidad que no alcanza una pasada, la alcanza un bucle.

`Generador ⇄ (borrador / crítica) ⇄ Evaluador → OK`

- **Generador** (Sonnet 5.5): escribe el borrador y lo reescribe a partir del feedback.
- **Evaluador** (Opus 5.5): puntúa con criterios explícitos y enumera las correcciones.

**Cómo funciona**
1. El generador escribe un borrador.
2. El evaluador lo revisa con criterios explícitos.
3. Falla, feedback, regenera, revisa otra vez.

| Úsalo cuando | Evítalo cuando |
|---|---|
| hay un listón de calidad claro | no hay listón medible |
| la salida mejora con la crítica | una pasada es suficiente |
| el coste merece la pena | no hay margen de tiempo |

**Sirve para:** revisión de código (escribir, puntuar, corregir) · pulir textos (listón de tono y precisión) · traducción (retrotraducir para comprobar) · limpieza de datos (validar y repetir).

> **Regla de oro.** El bucle necesita una condición de parada y un límite de turnos, o no termina nunca. Puntúa con criterios explícitos, nunca a ojo.

```text
Redáctalo. Puntúa de 1 a 5 en precisión y claridad. Si es menos de 5, enumera
las correcciones y reescribe. Para al aprobar o a las 3 rondas.
```

---

## 07. El harness

**Envuelve el modelo: herramientas, contexto, hooks.**

El modelo es el motor; el harness es el coche. Herramientas mínimas con una sola función cada una, un contexto corto que se carga bajo demanda, un sandbox y hooks que se disparan en cada llamada a herramienta y en cada edición. Vale para cualquier modelo (Opus, Sonnet o Haiku 5.5).

`{herramientas, hooks, contexto, permisos} → el modelo`

- **Herramientas + contexto**: pocas herramientas, CLAUDE.md corto, archivos bajo demanda.
- **Hooks + sandbox** (deterministas, sin modelo): bloquean secretos antes de que se ejecute una herramienta y pasan lint tras cada edición. Son código que ejecuta el harness, no una decisión del modelo.

**Cómo funciona**
1. Menos herramientas, una función cada una, errores que enseñan.
2. CLAUDE.md corto, archivos bajo demanda, compactación.
3. Lecturas automáticas, acciones de riesgo piden permiso, todo en sandbox.

| Úsalo cuando | Evítalo cuando |
|---|---|
| cualquier agente de código real | un prompt de una sola vez |
| sesiones largas | no hay nada que ejecutar |
| las acciones tocan un sistema real | un script de usar y tirar |

**Sirve para:** agentes de código (herramientas, repo, hooks de CI) · agentes de operaciones (en sandbox, acciones con permiso) · agentes de datos (consultar, escribir, verificar) · sesiones largas (compactación, memoria).

> **Regla de oro.** Antes de ejecutar una herramienta: bloquea secretos. Después de cada edición: formato, lint, typecheck. Sin excepciones, y las lecturas nunca piden permiso.

```text
Audita mis herramientas, fusiona las que se solapan y añade hooks que bloqueen
secretos antes de ejecutar y pasen lint tras cada edición.
```

---

## 08. Evals

**Puntúa cada cambio. Quédate con lo que gana.**

No puedes mejorar lo que no mides. Cada cambio en el harness o en el prompt se puntúa en éxito, tokens y turnos contra un conjunto fijo de tareas reales, y solo se quedan los cambios que suben la nota. Las evals no dependen del modelo: si hace falta un juez LLM (por ejemplo Opus 5.5), es una pieza más del conjunto; si la respuesta se puede comprobar con código o tests, mejor.

`v1 58% → v2 71% → v3 83% → v4 91%`

- **El conjunto de evals**: un conjunto pequeño y fijo de tareas reales con respuestas correctas conocidas.
- **El registro**: cada ejecución queda registrada para poder reproducir un fallo.

**Cómo funciona**
1. Crea un pequeño conjunto de evals con tareas reales.
2. Ejecútalo antes y después de cada cambio.
3. Mantén el cambio solo si la nota sube.

| Úsalo cuando | Evítalo cuando |
|---|---|
| publicas cambios a menudo | un script de usar y tirar |
| las regresiones salen caras | no hay tarea repetible |
| el sistema está en producción | el proyecto es puntual |

**Sirve para:** ajuste de prompts (A/B sobre el mismo conjunto) · cambios de harness (vigilar tokens y turnos) · cambio de modelo (comparar con tareas reales) · compuerta de regresión (bloquear caídas en CI).

> **Regla de oro.** Registra cada ejecución para poder reproducir un fallo. Quédate con lo que puntúa mejor, descarta el resto y nunca te fíes de una sola ejecución.

```text
Ejecuta mi eval de 20 tareas antes y después de este cambio. Reporta éxito,
tokens y turnos. Mantén el cambio solo si la nota sube.
```

---

## Cambios respecto a las fichas

1. **01, regla de oro.** En la Messages API los resultados de herramientas van en un mensaje de rol `user`, como bloques `tool_result`. "No como un nuevo turno del usuario" se ha cambiado por "como bloques `tool_result`, no como texto plano".
2. **01, introducción.** Se matiza que el consejo de Anthropic es empezar por lo más simple, que a menudo es una sola llamada y no un agente.
3. **07, Hooks + sandbox.** Se quita la etiqueta de Haiku 5.5: los hooks son deterministas y no los ejecuta un modelo.
4. **08, etiquetas de modelo.** Las evals son independientes del modelo; Opus 5.5 solo aparece como posible juez.
5. **04 y 05.** Se añade una línea que distingue paralelización (partes fijas) de orquestador (partes decididas por el modelo).
