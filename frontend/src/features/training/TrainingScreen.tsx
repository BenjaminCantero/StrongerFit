import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Screen } from '../../components/Screen';
import { AppButton } from '../../components/ui/AppButton';
import { AppText } from '../../components/ui/AppText';
import { PreviewNotice } from '../../components/ui/PreviewNotice';
import { Card } from '../../components/ui/Card';
import { spacing } from '../../theme';
import { ExerciseCard } from './components/ExerciseCard';
import { ExerciseDetails } from './components/ExerciseDetails';
import { ExerciseTimer } from './components/ExerciseTimer';
import { RestTimer } from './components/RestTimer';
import { SessionControls } from './components/SessionControls';
import { SessionDialog } from './components/SessionDialog';
import { currentTimeLabel, todayDateKey } from '../../shared/calendar';
import type { Zone } from '@strongerfit/training-engine';
import { activeSet, overloadSuggestions, sessionLogs, sessionRecord, sessionSummary, type SessionState, type SessionTemplate } from './domain/session';
import type { OverloadDecision } from './components/OverloadSuggestions';
import { TrainingSummaryScreen } from './TrainingSummaryScreen';
import { newRecords } from '../progress/domain/records';
import type { WorkoutRecord } from '../progress/domain/progress';
import { useTrainingSession } from './useTrainingSession';
import { isUuid, newClientId } from '../../lib/data/ids';
import { useTimerAlert } from './timerAlerts';
import { pauseTimer, type TimerRun, type TimerSpec } from './domain/timers';
import { distributeSessionEnergy, exerciseById } from '@strongerfit/training-engine';

type SessionRecord = NonNullable<ReturnType<typeof sessionRecord>>;
type Props = {
  template: SessionTemplate | null;
  sample?: boolean;
  restored?: { sessionId: string; state: SessionState };
  onPersist?: (sessionId: string, state: SessionState) => void;
  onExit: () => void;
  onViewHistory: () => void;
  onRecord: (record: SessionRecord, state: SessionState) => void;
  previous?: WorkoutRecord[];
  zones?: Zone[];
  onLoadDecision?: (decision: OverloadDecision) => void;
  timerPresets?: Record<string, TimerSpec>;
  onTimerPreset?: (exerciseId: string, restSeconds: number, spec: TimerSpec) => void;
  weightKg?: number | null;
};

export function TrainingScreen({ template, ...actions }: Props) {
  const { onExit } = actions;
  if (!template) return (
    <Screen title="Tu entrenamiento" safeBottom>
      <Card>
        <AppText variant="heading">No hay una sesión activa</AppText>
        <AppText tone="muted">Tu sesión aparecerá aquí cuando tengas una rutina preparada.</AppText>
        <AppButton label="Volver a Inicio" onPress={onExit} />
      </Card>
    </Screen>
  );
  return <TrainingSession template={template} {...actions} />;
}

function TrainingSession({ template, sample = false, restored, onPersist, onExit, onViewHistory, onRecord, previous, zones = [], onLoadDecision, timerPresets, onTimerPreset, weightKg }: Props & { template: SessionTemplate }) {
  // Historial previo a esta sesión: los récords se comparan contra él, no contra la sesión recién registrada.
  const [before] = useState(() => previous ?? []);
  const { state, exercise, elapsedSeconds, restSeconds, send } = useTrainingSession(template, restored?.state);
  // UUID: es la clave idempotente del envío (client_id). Borradores viejos reciben uno nuevo.
  const [sessionId] = useState(() => restored?.sessionId && isUuid(restored.sessionId) ? restored.sessionId : newClientId());
  const [timerRun, setTimerRun] = useState<TimerRun | null>(null);
  const [dialog, setDialog] = useState<'details' | 'finish' | 'next' | null>(null);
  const paused = state.status === 'paused';
  const next = state.exercises[state.exerciseIndex + 1];
  const summary = sessionSummary(state);
  const energy = weightKg ? distributeSessionEnergy(state.exercises.flatMap((exercise) => {
    const catalog = exercise.exerciseId ? exerciseById(exercise.exerciseId) : undefined;
    if (!catalog) return [];
    return [{ exerciseId: catalog.id, met: catalog.met, restSeconds: exercise.restSeconds, tempo: exercise.tempo,
      sets: exercise.sets.filter((set) => set.completed).map((set) => ({ reps: exercise.measure === 'duration' ? null : set.reps,
        durationSeconds: exercise.measure === 'duration' ? set.reps : null, kind: set.calibration ? 'calibration' as const : 'work' as const })) }];
  }), weightKg, elapsedSeconds) : [];

  function togglePause() {
    const now = Date.now();
    if (!paused) setTimerRun((current) => current?.startedAtMs != null ? pauseTimer(current, now) : current);
    send({ type: 'toggle-pause', now });
  }

  function goToNext() {
    setTimerRun(null);
    send({ type: 'next-exercise' });
  }

  function nextExercise() {
    if (activeSet(exercise)) setDialog('next');
    else goToNext();
  }

  const recorded = state.status === 'finished' && summary.completedSets > 0;
  useTimerAlert(state.status === 'active' ? state.rest.endsAtMs : null, 'Descanso terminado', `Sigue con ${exercise.name}`);

  // Cada cambio de la sesión se guarda como borrador hasta finalizar (RNF-06).
  useEffect(() => { onPersist?.(sessionId, state); }, [onPersist, sessionId, state]);

  useEffect(() => {
    // El id de la sesión evita duplicados si el efecto se repite.
    const record = sessionRecord(state, { id: sessionId, date: todayDateKey(), time: currentTimeLabel() });
    if (record) onRecord(record, state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status]);

  if (state.status === 'finished') return (
    <TrainingSummaryScreen
      state={state}
      elapsedSeconds={elapsedSeconds}
      recorded={recorded}
      records={newRecords(before, sessionLogs(state)).map((record) => ({
        ...record, name: state.exercises.find((item) => item.exerciseId === record.exerciseId)?.name ?? record.exerciseId }))}
      suggestions={overloadSuggestions(state, zones)}
      energy={energy.map((item) => ({ ...item, name: state.exercises.find((exercise) => exercise.exerciseId === item.exerciseId)?.name ?? item.exerciseId }))}
      onLoadDecision={onLoadDecision}
      onGoHome={onExit}
      onViewHistory={onViewHistory}
    />
  );

  return (
    <Screen safeBottom>
      <PreviewNotice local={!sample}>{sample ? 'Vista previa · Sesión de ejemplo y cambios solo en memoria' : 'Se guarda en este dispositivo hasta que finalices la sesión'}</PreviewNotice>
      <SessionControls title={state.title} elapsedSeconds={elapsedSeconds} paused={paused}
        onPause={togglePause} onFinish={() => setDialog('finish')} />
      <ExerciseCard key={exercise.id} exercise={exercise} paused={paused} onDetails={() => setDialog('details')}
        rest={restSeconds > 0 ? <RestTimer seconds={restSeconds} durationSeconds={state.rest.durationMs / 1000} paused={paused}
          onAdd={() => send({ type: 'add-rest', now: Date.now() })} onSkip={() => send({ type: 'skip-rest' })} /> : undefined}
        onAddSet={() => send({ type: 'add-set' })}
        onComplete={(setId, weightKg, reps, reserve) => send({ type: 'complete-set', exerciseId: exercise.id, setId, weightKg, reps, reserve, now: Date.now() })} />
      <ExerciseTimer exercise={exercise} paused={paused} run={timerRun} setRun={setTimerRun}
        preset={exercise.exerciseId ? timerPresets?.[exercise.exerciseId] : undefined}
        onIntervalStart={exercise.exerciseId && onTimerPreset ? (spec) => onTimerPreset(exercise.exerciseId!, exercise.restSeconds, spec) : undefined} />
      {next ? <Card style={styles.nextCard}>
        <AppText variant="label" tone="brand">Siguiente ejercicio</AppText>
        <AppText variant="header">{next.name}</AppText>
        <AppButton label="Ir al siguiente ejercicio" icon="arrow-forward-outline" disabled={paused} onPress={nextExercise} />
      </Card> : <AppButton label="Finalizar entrenamiento" icon="checkmark-circle-outline" onPress={() => setDialog('finish')} />}

      <SessionDialog title={dialog === 'details' ? exercise.name : dialog === 'next' ? '¿Cambiar de ejercicio?' : '¿Finalizar entrenamiento?'}
        visible={dialog !== null} onClose={() => setDialog(null)}>
        {dialog === 'details' ? <ExerciseDetails exercise={exercise} onClose={() => setDialog(null)} />
          : dialog === 'next' ? <>
            <AppText>Quedan series pendientes en este ejercicio. Puedes pasar al siguiente; las series pendientes no se marcarán como completadas.</AppText>
            <AppButton label="Continuar al siguiente" onPress={() => { goToNext(); setDialog(null); }} />
            <AppButton label="Seguir en este ejercicio" variant="secondary" onPress={() => setDialog(null)} />
          </> : <>
            <AppText>Completaste {summary.completedSets} de {summary.totalSets} series. Al finalizar se detendrán los temporizadores.</AppText>
            <AppText tone="muted">La sesión se añadirá al historial de Progreso solo mientras la app esté abierta; aún no se guarda en el dispositivo ni en la nube.</AppText>
            <AppButton label={sample ? 'Finalizar sesión de ejemplo' : 'Finalizar sesión'} onPress={() => { send({ type: 'finish', now: Date.now() }); setDialog(null); }} />
            <AppButton label="Seguir entrenando" variant="secondary" onPress={() => setDialog(null)} />
          </>}
      </SessionDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nextCard: { gap: spacing.sm },
});
