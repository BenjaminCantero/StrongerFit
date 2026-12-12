import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppDialog } from '../../../components/ui/AppDialog';
import { AppPressable } from '../../../components/ui/AppPressable';
import { AppText } from '../../../components/ui/AppText';
import { features } from '../../../shared/features';
import { colors, layout, radius, spacing } from '../../../theme';
import type { MealId } from '../domain/food-entry';
import { MealSelector } from './MealSelector';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Hoja para elegir cómo agregar una comida: buscar, escanear un envase o fotografiar el plato.
export function AddFoodSheet({ visible, meal, onMealChange, onClose, onSearch, onBarcode, onPhoto }: {
  visible: boolean; meal: MealId; onMealChange: (meal: MealId) => void; onClose: () => void;
  onSearch: (meal: MealId) => void; onBarcode: () => void; onPhoto: () => void;
}) {
  const options: { key: string; icon: IconName; title: string; hint: string; onPress: () => void }[] = [
    { key: 'search', icon: 'search-outline', title: 'Buscar un alimento', hint: "Escribe su nombre, por ejemplo 'arroz'.", onPress: () => onSearch(meal) },
    ...(features.barcode ? [{ key: 'barcode', icon: 'barcode-outline' as const, title: 'Escanear un envase', hint: 'Usa la cámara en el código de barras.', onPress: onBarcode }] : []),
    ...(features.foodPhoto ? [{ key: 'photo', icon: 'camera-outline' as const, title: 'Sacar foto al plato', hint: 'Te damos una estimación de calorías.', onPress: onPhoto }] : []),
  ];
  return (
    <AppDialog title="¿Qué comiste?" visible={visible} onClose={onClose}>
      <MealSelector selected={meal} onSelect={onMealChange} />
      {options.map(({ key, icon, title, hint, onPress }) => (
        <AppPressable key={key} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={hint} onPress={onPress}
          style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
          <View style={styles.icon}><Ionicons name={icon} size={22} color={colors.brand} /></View>
          <View style={styles.text}>
            <AppText variant="header">{title}</AppText>
            <AppText variant="caption" tone="muted">{hint}</AppText>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </AppPressable>
      ))}
    </AppDialog>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.touchTarget, padding: spacing.md,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.surfaceHigh, backgroundColor: colors.white },
  icon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xs },
  pressed: { opacity: 0.8 },
});
