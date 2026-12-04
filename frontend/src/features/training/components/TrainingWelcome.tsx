import { FeatureWelcome, type WelcomeStep } from '../../../components/FeatureWelcome';

const steps: WelcomeStep[] = [
  { icon: 'calendar-outline', title: 'Tu plan de la semana', body: 'Elige el día en tu plan. Si aún no tienes rutina, puedes pedir sugerencias según tus preferencias, elegir un programa clásico o armarla desde el catálogo de ejercicios.' },
  { icon: 'play-circle-outline', title: 'Empieza tu sesión', body: 'Toca «Iniciar entrenamiento». Cada ejercicio te muestra cómo hacerlo con su figura animada y la carga sugerida.' },
  { icon: 'checkmark-circle-outline', title: 'Registra cada serie', body: 'Ajusta kg y repeticiones y toca el botón ✓ «Completar serie». El descanso empieza solo y puedes omitirlo. Si te interrumpen, la sesión queda guardada para continuarla.' },
  { icon: 'trending-up-outline', title: 'Termina y progresa', body: '«Finalizar entrenamiento» te muestra un resumen. Con lo que registras, ajustamos tus próximas cargas para que sigas mejorando.' },
];

// Bienvenida de Entrenamiento (4 pasos). El padre marca la bienvenida como vista en `onClose` y `onStart`.
export function TrainingWelcome({ onClose, onStart }: { onClose: () => void; onStart: () => void }) {
  return <FeatureWelcome steps={steps} ctaLabel="¡Vamos a entrenar!" showLogo onClose={onClose} onStart={onStart} />;
}
