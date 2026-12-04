import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { PlanScreen } from '../../features/training/PlanScreen';
import { useSessionDraft } from '../../features/training/useSessionDraft';
import { TrainingWelcome } from '../../features/training/components/TrainingWelcome';
import { hasSeenWelcome, markWelcomeSeen } from '../../features/training/welcome';
import { usePreviewMode } from '../../features/dev/previewMode';
import { useProfile } from '../../features/profile/useProfile';

export default function TrainingRoute() {
  const router = useRouter();
  const { profile } = useProfile();
  const { draft, discard } = useSessionDraft();
  const previewMode = usePreviewMode();
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  // Se activa si el usuario abre la bienvenida a mano: la lectura pendiente ya no debe abrirla.
  const manual = useRef(false);
  // Se lee la marca guardada antes de abrir la bienvenida, para no mostrarla un instante a quien ya la vio.
  // Con datos de ejemplo (vista previa de desarrollo) no se abre sola.
  useEffect(() => {
    if (previewMode) return;
    let active = true;
    // Si la lectura falla no se abre sola.
    hasSeenWelcome().then((seen) => { if (active && !manual.current && !seen) setWelcomeOpen(true); }).catch(() => {});
    return () => { active = false; };
  }, [previewMode]);
  function closeWelcome() {
    setWelcomeOpen(false);
    markWelcomeSeen().catch(() => {});
  }
  return <>
  <PlanScreen profile={profile} draft={draft} onDiscard={discard} onCatalog={() => router.push('/exercises')} onPrograms={() => router.push('/programs')}
    onSuggestions={() => router.push('/routine-suggestions')} onShowWelcome={() => { manual.current = true; setWelcomeOpen(true); }}
    onResume={() => router.push({ pathname: '/session', params: { resume: '1' } })}
    onStart={(day) => router.push({ pathname: '/session', params: { day: String(day) } })} />
  {/* Solo se monta abierta: cada apertura empieza en el paso 1 con estado nuevo. */}
  {welcomeOpen && <TrainingWelcome onClose={closeWelcome} onStart={closeWelcome} />}
  </>;
}
