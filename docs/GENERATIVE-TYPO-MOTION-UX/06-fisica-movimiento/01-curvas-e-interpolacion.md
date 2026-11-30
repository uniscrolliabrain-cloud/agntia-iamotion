# Curvas y modelos matemáticos
Normalizar u=clamp((t-start)/duration,0,1). Para valores escalares x=x0+(x1-x0)*E(u). Si duración cero, resolver al destino sin división. Interpolar colores en espacio explícito; no interpolar cadenas semánticas. Para transformaciones definir orden y origen. Evitar extrapolación en opacidad.
## Catálogo propuesto
linear: progreso uniforme, indicadores cuantitativos reales.
standard: cubic-bezier(.4,0,.2,1), transiciones generales.
enter: cubic-bezier(.16,1,.3,1), entrada desacelerada.
exit: cubic-bezier(.4,0,1,1), salida breve.
gentle: cubic-bezier(.25,.1,.25,1), sustitución.
spring: reservado para objetos espaciales, no prosa.
Una Bézier temporal requiere resolver Bx(s)=u y evaluar By(s), no sustituir directamente s=u. Usar Newton acotado y bisección de respaldo; validar x1,x2 en [0,1]. Definir tolerancia y límite de iteraciones. No permitir overshoot para propiedades acotadas.
## Resortes
m*x''+c*x'+k*(x-target)=0; m,k positivos, c no negativo. zeta=c/(2*sqrt(k*m)). Subamortiguado oscila, crítico converge sin oscilación en condiciones típicas, sobreamortiguado converge lentamente. Preferir solución analítica o integrador de paso fijo probado; no Euler variable sin límites. Terminar cuando error y velocidad estén bajo tolerancia durante ventana definida; imponer deadline y settle. En retarget conservar posición y velocidad cuando sea compatible. Reducir movimiento desactiva resorte.
## Referencias técnicas
CSS Easing Functions Level 2 https://www.w3.org/TR/css-easing-2/ ; Web Animations https://www.w3.org/TR/web-animations-1/ . Referencias propuestas, no revisión bibliográfica exhaustiva.
