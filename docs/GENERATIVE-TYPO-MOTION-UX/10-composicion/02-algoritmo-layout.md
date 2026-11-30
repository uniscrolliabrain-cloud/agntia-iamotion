# Resolución determinista de layout
Entrada: árbol semántico, tamaños intrínsecos, restricciones de componentes, ancho disponible, idioma, zoom, tema y preferencias. Salida: árbol de layout con variante, orden, spans, overflow y fallback.
1. Medir min-content y max-content mediante capacidades del cliente; no asumir ancho por caracteres.
2. Generar candidatos stack/grid/split según relaciones semánticas y restricciones.
3. Rechazar candidatos con overflow no gestionado, pérdida de orden, foco inaccesible o controles demasiado pequeños.
4. Puntuar legibilidad, continuidad, aprovechamiento espacial y coste de reflow; penalizar columnas desequilibradas y fragmentación.
5. Resolver empate por menor complejidad y clave estable. Mantener variante previa mientras siga siendo válida dentro de margen de histéresis.
6. Aplicar layout mediante CSS Grid/Flex y container queries; evitar mediciones síncronas repetidas.
## Cálculo de columnas
n=max(1,min(nMax,floor((W+g)/(m+g)))) para ancho disponible W, gap g y mínimo m positivo. Si W<m, stack y fallback de componente. No garantiza que contenidos intrínsecos quepan: validar wrapping y min-width.
## Ejemplo
W=720, m=220, g=16 → 3 columnas; W=360 → 1. Para indicadores relacionados se permite dos columnas si su contrato mínimo lo admite. Nunca ocultar valores críticos para mantener simetría.
## Estabilidad
No reoptimizar árbol completo por token. Recalcular región afectada en cambio material de tamaño o datos. Evitar ciclos ResizeObserver/layout; agrupar lecturas y escrituras. Mantener ancla y claves. No aplicar transición geométrica durante selección o lectura activa.
