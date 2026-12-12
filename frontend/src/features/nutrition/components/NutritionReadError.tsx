import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { Card } from '../../../components/ui/Card';
import { dataErrorMessage, toDataError } from '../../../lib/data/errors';

export function NutritionReadError({ error, label, retry }: { error: unknown; label: string; retry: () => unknown }) {
  if (!error) return null;
  return <Card tone="low">
    <AppText accessibilityRole="alert">No pudimos cargar {label}. {dataErrorMessage(toDataError(error))}</AppText>
    <AppButton label="Volver a cargar" variant="secondary" onPress={() => { void retry(); }} />
  </Card>;
}
