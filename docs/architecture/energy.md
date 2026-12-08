# Energía de entrenamiento

Cada sesión guarda un snapshot con la regla `energy-met-v1`, el peso medido más reciente en o antes de la fecha de la sesión y el detalle por ejercicio. No se vuelve a calcular el historial cuando cambia el peso, el catálogo o la regla.

La estimación usa MET neto: `(MET - 1) × 3,5 × peso_kg / 200 × minutos`. El resultado se redondea a 5 kcal. El tiempo real de la sesión se distribuye entre ejercicios según `tiempo estimado × (MET - 1)`; fuerza estima repeticiones por tempo (o 3 s) y descansos sin el último, mientras que cardio usa segundos registrados. Las series de calibración completadas cuentan como trabajo real.

Los MET proceden del *Compendium of Physical Activities 2011*: pesas generales 3,5, sentadillas/peso muerto 5,0, potencia 6,0, calistenia moderada 3,8, isométricos 3,0 y valores específicos de cardio. Es una referencia poblacional, no una medición clínica: puede diferir aproximadamente ±20–30 %.
