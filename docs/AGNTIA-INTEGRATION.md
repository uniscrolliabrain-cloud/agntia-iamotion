# Contrato de integración vertical con agente

Base observada: 8ac97471d853785375e2bd94a8a1b0ca4b0a4b0f, README.md. Documento de objetivos y comprobaciones pendientes, no certificación.

## Estado e instalación
README declara fase 1 integrada en main, certificación pendiente, Hono/pnpm/TypeScript. Verificar build y exports de @agntia/motion, artefacto fijado y compatibilidad del padre. Respetar main canónica y campañas archivadas; no modificar trabajo tipográfico existente.
## Vertical dogfood
Factoría fase 1: motion typography, gráficos, iconos, fondos, composiciones y activos audiovisuales reutilizables para marcas, web, social y vídeo. Entradas: referencia de marca/revisión, plantilla, parámetros y formato objetivo. Salidas: activo, formato, versión, parámetros reproducibles, digest, tiempo/coste. Reutilizar plantillas ligeras y comportamiento existente; no implementar fase 2 adaptativa.
## APIs
No imponer proveedor externo; identificar dependencias reales por renderizador. Blender/host si operación lo necesita, verificar entorno. No almacenar datos privados en repo público.
## Pendientes de aceptación
Build/export reproducible, fixture de activo, límites de render, errores tipados, referencia de versión y digest, integración con documentos/branding/web del padre. No certificar por README.

## Léxico y propagación
Referencia rectora: https://github.com/uniscrolliabrain-cloud/agente/blob/integration/agntes/docs/agntes/design/05-REPOSITORIOS-HIJOS.md . Usar contrato de capacidad nativo del padre, identificadores exactos y versiones/digests; los nombres de operaciones aquí no son IDs publicados. Slow propone, kernel autoriza, runtime ejecuta, Fast comunica. El hijo recibe alcance mínimo y no autoridad empresarial, perfiles completos ni credenciales globales. Mapear resultados tipados a entidades/documentos/proyectos existentes, recibos y evidencia; bus/grafo/cognición cuando corresponda, sin duplicar stores. Correlación causal, tenant, operación, versión, idempotencia, estado y referencias de artefactos se vinculan en el adaptador nativo del padre; no inventar envelope universal. Aceptado no equivale a confirmado; incertidumbre requiere reconciliación. Registrar trazas, duración, coste, errores y fuentes sin secretos. No publicar ni instalar automáticamente.
