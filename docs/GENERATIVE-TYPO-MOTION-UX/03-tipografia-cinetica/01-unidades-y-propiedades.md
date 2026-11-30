# M03 — Unidades y propiedades tipográficas

Jerarquía: byte → punto de código → grafema extendido → palabra → frase → línea visual → párrafo → bloque → composición. Los límites de línea dependen del layout, no del transporte. Una ligadura no equivale necesariamente a un grafema. No animar cada carácter mediante spans si rompe shaping, bidi o selección. Mantener texto semántico único accesible y capas decorativas aria-hidden cuando proceda.

Propiedades: opacidad, traslación, escala, máscara, desenfoque, color, fondo, tracking, interlineado, peso, ancho, optical size y ejes variables específicos de fuente. Clasificar por coste: composición potencialmente barata (transform/opacity), pintura (color, máscara, blur), layout (ancho, tracking, tamaño). Verificar en navegador: ninguna propiedad garantiza aceleración.

Unidades: ms, px CSS, em, valores normalizados y ejes de fuente declarados. Prohibir valores no finitos, duraciones negativas, curvas inválidas y ejes ausentes. Conservar dirección de escritura, saltos, contraste y texto copiable. La animación nunca es la fuente de verdad del texto.
