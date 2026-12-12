import { useState } from 'react';
import { AppPressable } from '../../../components/ui/AppPressable';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, View } from 'react-native';
import { AppText } from '../../../components/ui/AppText';
import { Card } from '../../../components/ui/Card';
import { colors, radius, spacing } from '../../../theme';
import { foodImages } from '../data/food-images';
import type { Food } from '../domain/food-entry';
import { formatKcal } from '../presentation';

export function FoodSummary({ food }: { food: Food }) {
  const [expanded, setExpanded] = useState(false);
  const recipe = food.provenance?.estimated === true ? food.provenance : null;
  return (
    <Card tone="low" style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.image, styles.placeholder]} accessible accessibilityLabel={food.name}>
          <Ionicons name="nutrition-outline" size={25} color={colors.brand} />
          {foodImages[food.id] && <Image source={foodImages[food.id]} style={styles.photo} />}
        </View>
        <View style={styles.description}>
          <AppText variant="label" tone="muted">{recipe ? 'Estimado' : food.verified ? 'Alimento del catálogo USDA' : 'Alimento no verificado'}</AppText>
          <AppText variant="header" accessibilityRole="header">{food.name}</AppText>
          <AppText variant="caption" tone="muted">Base: {formatKcal(food.per100g.kcal)} kcal / 100 g</AppText>
          {recipe && <AppText variant="caption" tone="muted">Receta StrongerFit · calculada con ingredientes</AppText>}
        </View>
      </View>
      <AppPressable accessibilityRole="button" accessibilityLabel="Ver fuente" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.note}>
        <Ionicons name="information-circle-outline" size={20} color={colors.brand} />
        <AppText variant="label" tone="brand">{expanded ? 'Ocultar fuente' : 'Ver fuente'}</AppText>
      </AppPressable>
      {expanded && <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={16} color={colors.brand} />
        <AppText variant="caption" tone="muted" style={styles.noteText}>{food.provenance?.source === 'USDA FoodData Central'
          ? `Fuente: USDA FoodData Central · ${food.provenance.dataset} ${food.provenance.version} · FDC ${food.provenance.fdcId} · ${food.provenance.license}. Importado: ${food.provenance.importedAt}.${food.sourceName ? ` Descripción original: ${food.sourceName}.` : ''}`
          : recipe ? `Fuente: StrongerFit · ${recipe.dataset} ${recipe.version} · ${recipe.license}. Estimado a partir de ${recipe.ingredients.length} ingredientes y ${recipe.yield.cookedGrams} g de rendimiento (${recipe.yield.servings} ${recipe.yield.servings === 1 ? 'porción' : 'porciones'}). ${recipe.reason} Sin revisión nutricionista; disponible para registro manual.`
          : 'Fuente: catálogo propio de StrongerFit. Valores aproximados, no verificados. Disponible para registro manual; excluido de los planes de comidas automáticos.'}</AppText>
      </View>}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  image: { width: 64, height: 64, borderRadius: radius.md, overflow: 'hidden' },
  photo: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', resizeMode: 'cover' },
  placeholder: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  description: { flex: 1, gap: spacing.xs },
  note: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  noteText: { flex: 1 },
});
