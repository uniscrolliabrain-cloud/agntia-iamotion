# Registro de antipatrones
| Antipatrón | Consecuencia | Corrección |
|---|---|---|
| animar cada token | ruido y latencia | agrupar unidades |
| shimmer sin actividad | falsa expectativa | estado real |
| porcentaje inventado | engaño operativo | indeterminado |
| gráfico sin datos | desinformación | texto |
| CSS/JS del LLM | ejecución no confiable | catálogo |
| reflow por delta | pérdida de lectura | commit estable |
| remontar controles | pérdida de edición | claves |
| celebración de unknown | falsa confirmación | etiqueta explícita |
| overlay ornamental | bloqueo de interacción | capa no interactiva |
| loop infinito | fatiga y consumo | pausa/cancelación |
| replay animado histórico | confusión temporal | snapshot estático |
| perfilado encubierto | privacidad | preferencias explícitas |
Cada incidente futuro debe registrar causa, contrato violado, fixture reproducible, corrección y gate de regresión. No usar esta lista como sustituto de pruebas.
