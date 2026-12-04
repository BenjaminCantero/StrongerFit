import { FeatureWelcome, type IconName, type WelcomeStep } from '../../../components/FeatureWelcome';
import { features } from '../../../shared/features';

const ways: { icon: IconName; text: string }[] = [
  { icon: 'search-outline', text: "Buscar: escribe el nombre, por ejemplo 'arroz'." },
  ...(features.barcode ? [{ icon: 'barcode-outline' as const, text: 'Escanear: apunta la cámara al código de barras del envase.' }] : []),
  ...(features.foodPhoto ? [{ icon: 'camera-outline' as const, text: 'Foto: sácale una foto al plato y te damos una estimación.' }] : []),
];

const steps: WelcomeStep[] = [
  { title: '¡Te damos la bienvenida a tu alimentación!', body: 'Aquí anotas lo que comes y te ayudamos a llegar a tu meta, sin complicarte.' },
  { icon: 'add-circle-outline', title: 'Agregar es fácil', body: `Puedes registrar una comida de ${ways.length === 1 ? 'una forma' : `${ways.length} formas`}:`, items: ways },
  { icon: 'flame-outline', title: 'Tus números, sin complicaciones', body: 'Las calorías son la energía de lo que comes. La proteína ayuda a tus músculos a recuperarse y crecer.' },
];

// Bienvenida de Alimentación: solo configura la bienvenida genérica.
// `onClose` corre al saltar o cerrar; `onStart` desde el botón final. El padre marca la bienvenida como vista.
export function NutritionWelcome({ onClose, onStart }: { visible?: boolean; onClose: () => void; onStart: () => void }) {
  return <FeatureWelcome steps={steps} ctaLabel="Registrar mi primera comida" ctaIcon="add-outline" showLogo onClose={onClose} onStart={onStart} />;
}
