# M07 — Gramática espacial
Propuesta de diseño, no implementación. Presenter selecciona composición; IAMotion resuelve expresión visual.
## Primitivas
Stack, inline, grid, split, flow, overlay, inset, divider, spacer, disclosure, scroll-region, collection, anchored-region. Cada una declara restricciones de tamaño, orden de lectura, alineación, wrapping, overflow y fallback. Overlay requiere motivo funcional y política de foco; no utilizar para decoración que intercepte eventos.
## Relaciones
Contención, proximidad, alineación, continuidad, contraste, repetición, dependencia y separación. La proximidad expresa relación, no sustituye etiquetas. El orden DOM sigue significado y navegación, no posición arbitraria.
## Tokens
Espaciado inicial 4/8/12/16/24/32/48 px CSS; radios y tipografía resueltos desde tema. Valores candidatos, no canon certificado. Densidad compacta, normal, amplia; no reducir objetivos táctiles por densidad. Usar unidades relativas para texto. Limitar ancho de prosa por medida tipográfica, no por número fijo de píxeles.
## Composiciones
Narrativa: texto→evidencia→interpretación. Comparación: encabezado→matriz→conclusión. Dashboard: contexto→indicadores→series→detalle. Formulario: propósito→campos→validación→acción. Inspector: entidad→propiedades→evidencia→acciones. Evitar tarjetas anidadas sin necesidad, títulos redundantes y separación artificial de cada frase.
