# Compilador determinista de coreografías
Entrada: catálogo versionado, árbol de destinos estables, intención autorizada, preferencias, presupuesto y estado visual actual. Salida: timeline normalizado con pistas, intervalos, propiedades, easing, fallback y reglas de interrupción.
1. Resolver variantes y validar targets.
2. Construir DAG de dependencias start-with, after-start, after-end y offset. Rechazar ciclos y referencias inexistentes.
3. Orden topológico estable por id; calcular inicio máximo de restricciones entrantes. Duración total=max(fin).
4. Detectar intervalos solapados por target+propiedad. Rechazar salvo mezcla explícita con semántica definida. Transform puede componerse por canales ordenados; opacidad no debe multiplicarse accidentalmente.
5. Aplicar prioridades y presupuesto: eliminar pistas decorativas, reducir stagger, sustituir por fallback; nunca eliminar contenido.
6. Emitir timeline inmutable y hash de entrada canónica. Determinismo del plan no implica identidad pixel a pixel entre dispositivos.
## Ejemplo título
opacity 0–180 ms; translateY 0–240 ms desde 3px; tracking opcional 40–240 ms solo si no altera wrapping. Publicación semántica t=0; settled t=240. En lectura activa eliminar tracking. En reduced motion publicar estático.
## Stagger
Para N elementos, delay_i=i*min(step, budget/max(1,N-1)); N=0 no genera pistas. Reservar duración de cada pista antes de asignar presupuesto de stagger. Agrupar por bloques cuando N grande.
## Interrupción
cancel: retirar efecto y mantener estado semántico correcto; settle: aplicar destino; retarget: muestrear estado actual y recompilar. Un evento terminal del runtime cancela actividad. Pestaña suspendida: reconciliar con tiempo monotónico al volver, no reproducir cola ornamental histórica.
