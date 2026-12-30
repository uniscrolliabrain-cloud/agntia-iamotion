# 05 — Prompts granulares por ola / squad

Regla común en todos: no destruyas trabajo; prohibido acortar/cambiar código que funciona; solo termina y recablea; repo solo gana; Alfonso sí por gate; este repo solo software, traductor LLM e interfaz amigable después en `agente`; consola técnica solo diagnóstico interno.

**Fase 1-2 inventario/ontología:** Solo lectura primero. Genera inventario vivo por categorías, dominios, policy, ontologías, archivos, % diseño/código/usable, declared_only. Schema ontología y validador. Gate regenerar sin diff, pieza sin categoría rechazada.

**Fase 3-4 wiring/C8:** Mapea archivo→categoría→capacidad→plantilla→efecto. Lista 13 main + 5 rama con ejecutor, host, test, hueco. Plan merge sin ejecutar. Gate cero huérfanos sin explicación.

**Fase 5 plantillas/intención:** Catálogo `templates/` legible máquina, 10 plantillas mínimo logo vivo, intro reel, nombre neón, texto cristal, icono respira, transición, portada, objeto salta estela, fondo ambiental, buggy saltando. Cada una id, nombre humano, frases, parámetros/límites/defaults con gusto, ops/efectos internos, ejemplos. Contrato intención validado. Gate LLM externo elige sin inventar, fuera límites error corregible.

**Fase 6 efectos:** Conecta 9 FX rama a preview/render, cadena ≤16, intensidad 0-1, determinista. Ordena 191 restantes por familia valor/coste, sin prometerlos. Gate misma entrada mismo hash.

**Fase 7 circuito:** brief→propuesta no guardada→preview escena real→render PNG/SVG escena real→job→receipt, idempotencia, fail-closed, errores 400/403/404/409/413/422/503/500 traducidos con código IAMOTION plegable. Gate reintento no duplica, sin host 503.

**Fase 8 instalación agente:** Prepara tarball 18 ops, hashes manifiesto/artefacto, handoff test padre 13→18 y host assets/proposal/render/jobs con permisos tenant/actor/capacidad/recurso/revisión. No escribas en `agente` sin permiso explícito Alfonso. Gate padre falla cerrado sin host.

**Fase 9-10 C9/squad:** Ficha C9 por capacidad/plantilla y manual formación desde inventario. Reparte squad por dominios sin solape archivos, orden merge A contratos/plantillas, B efectos/preview, C render/jobs, D assets/RAG, E SDK/C9, F lab/CI. Gate agente nuevo aprende solo del manual.

**Fase 11 ejecución:** Ejecuta solo tu dominio, patchset mínimo, tests que puedan fallar, receipt. No toques archivos de otra ola. Gate suite verde por ola.

**Fase 12 cierre:** Certificación honesta, ledger, manual en `agente` con permiso, prueba no técnico hablando, interfaz amigable al final. Gate niño/gestoría/Sol crean sin saber Motion Graphics.
