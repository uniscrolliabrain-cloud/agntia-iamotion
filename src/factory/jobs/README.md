# jobs

Estado: cola local implementada y probada; sin workers distribuidos ni redis.

- `local-queue.ts`: `createLocalMotionJobQueue(options)` devuelve `inspect`, `dispatch`, `read`, `drain` y `cancel`.
- Estados: `queued`, `running`, `succeeded`, `failed`, `cancelled`. `drain()` procesa los trabajos en cola en orden de creación con el renderizador local determinista.
- Idempotencia: la clave `(tenantId, actorId, idempotencyKey)` identifica el trabajo. Repetir la misma spec devuelve el mismo `jobId`; una spec distinta con la misma clave falla con `IAMOTION_RENDER_IDEMPOTENCY_CONFLICT`.
- Persistencia opcional con `storeDir`: escribe `<storeDir>/jobs/<jobId>.json` y `<storeDir>/artifacts/<jobId>.<ext>` de forma atómica. Sin `storeDir`, la cola vive solo en memoria.
- Límites: 256 trabajos por cola por defecto, artefacto PNG/SVG de hasta 8 MiB y 1 048 576 píxeles, revisión de exportación tomada de `currentRevision` (por defecto 1) y presupuesto `byteBudget` validado antes de aceptar el artefacto.
- Falla cerrado: formato no soportado, presupuesto excedido, store corrupto (`IAMOTION_JOB_STORE_INVALID`) o cola llena (`IAMOTION_JOB_QUEUE_FULL`).

El registro público de un trabajo solo contiene `jobId`, `status`, `progress`, `error` y `artifacts[{format, bytes}]`.
