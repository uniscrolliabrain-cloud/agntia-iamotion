# Algoritmo híbrido de selección
Entrada: unidad semántica, intención explícita, datos tipados, procedencia, contexto de conversación, viewport, preferencias, catálogo versionado, presupuesto.
1. Extraer rasgos deterministas: cardinalidad, tipos, unidades, temporalidad, valores ausentes, relaciones, acciones disponibles.
2. Incorporar intención propuesta por LLM como señal no autoritativa. No inferir datos faltantes.
3. Recuperar candidatos por índice de intención y morfología.
4. Filtrar por contrato mínimo, procedencia, accesibilidad, permisos, soporte de cliente, presupuesto y solicitud explícita.
5. Puntuar candidatos supervivientes con función versionada.
6. Resolver empates por menor complejidad, luego id estable. Si no supera baseline textual por margen calibrado, usar texto.
7. Emitir plan tipado con reasonCodes, referencias de datos, versión de política y fallback.
## Función experimental
S = .30 utilidad + .25 fidelidad + .20 legibilidad + .10 continuidad + .10 interacción pertinente + .05 coherencia visual - penalizaciones de coste. Rasgos normalizados [0,1]; pesos iniciales no validados. Fidelidad mínima y permisos son filtros duros, no compensables. Evitar doble contabilización de rasgos correlacionados. Margen inicial .10 frente a baseline; calibrar por tarea.
## Ejemplo
Serie de ingresos mensuales: texto, tabla y línea candidatos. Si meses ordenables y unidades homogéneas, línea admisible; si solo dos valores, tabla puede ser mejor. Si faltan meses, representar huecos, no interpolar sin indicación. Si usuario solicita tabla, respetar salvo imposibilidad.
## Incertidumbre
Clasificador desconocido → baseline. Catálogo no disponible → texto. Datos contradictorios → exponer discrepancia. Nunca usar confianza autodeclarada del LLM como probabilidad calibrada.
