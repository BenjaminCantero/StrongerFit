// Explicaciones breves y sin jerga para cada número del diario.
export const HELP = {
  kcal: { title: 'Calorías (kcal)', body: 'Es la energía que te dan los alimentos. Tu meta diaria te ayuda a bajar, mantener o subir de peso.' },
  protein: { title: 'Proteína', body: 'Ayuda a construir y reparar tus músculos. Está en carnes, huevos, lácteos y legumbres.' },
  carbs: { title: 'Carbohidratos', body: 'Tu fuente principal de energía para entrenar. Está en pan, arroz, frutas y pastas.' },
  fat: { title: 'Grasas', body: 'Necesarias para tus hormonas y para absorber vitaminas. Prefiere palta, frutos secos y aceite de oliva.' },
} as const satisfies Record<'kcal' | 'protein' | 'carbs' | 'fat', { title: string; body: string }>;
