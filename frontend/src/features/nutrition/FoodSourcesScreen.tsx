import { Link } from 'expo-router';
import { StyleSheet } from 'react-native';
import { FOOD_CATALOG_VERSION } from '@strongerfit/nutrition-engine';
import { Screen } from '../../components/Screen';
import { AppText } from '../../components/ui/AppText';
import { Card } from '../../components/ui/Card';
import { colors, spacing } from '../../theme';

export function FoodSourcesScreen() {
  return <Screen>
    <AppText variant="title" accessibilityRole="header">Fuentes y licencias</AppText>
    <AppText tone="muted">Los valores dependen de la receta y la porción. Revisa los gramos y la etiqueta de tus productos.</AppText>
    <Card style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">USDA FoodData Central</AppText>
      <AppText>U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov.</AppText>
      <AppText>Catálogo: SR Legacy, abril de 2018; Survey (FNDDS), 2021–2023, publicado el 31 de octubre de 2024. Datos bajo CC0 1.0.</AppText>
      <AppText tone="muted">StrongerFit traduce los nombres al español de Chile y agrega sinónimos. Las preparaciones y medidas de FNDDS corresponden a recetas de Estados Unidos; pueden diferir de las chilenas. Los nutrientes se conservan de la fuente.</AppText>
      <Link href="https://fdc.nal.usda.gov/" style={styles.link}>FoodData Central</Link>
      <Link href="https://fdc.nal.usda.gov/download-datasets/" style={styles.link}>Datasets y versiones de USDA</Link>
      <Link href="https://creativecommons.org/publicdomain/zero/1.0/" style={styles.link}>Licencia CC0 1.0</Link>
    </Card>
    <Card style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">Open Food Facts</AppText>
      <AppText>Contiene datos de Open Food Facts y sus colaboradores, disponibles bajo la Open Database License (ODbL) 1.0. Se consultan al escanear códigos de barras y no forman parte del catálogo USDA empaquetado.</AppText>
      <AppText tone="muted">El contenido individual se ofrece bajo DbCL 1.0. Las imágenes, si se usan, están bajo CC BY-SA 3.0. Son datos colaborativos: revisa la etiqueta del envase.</AppText>
      <Link href="https://world.openfoodfacts.org/" style={styles.link}>Open Food Facts y colaboradores</Link>
      <Link href="https://opendatacommons.org/licenses/odbl/1-0/" style={styles.link}>Licencia ODbL 1.0</Link>
      <Link href="https://opendatacommons.org/licenses/dbcl/1.0/" style={styles.link}>Licencia DbCL 1.0</Link>
      <Link href="https://creativecommons.org/licenses/by-sa/3.0/" style={styles.link}>Licencia de imágenes CC BY-SA 3.0</Link>
    </Card>
    <Card style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">Recetas propias de StrongerFit</AppText>
      <AppText>Las recetas chilenas de StrongerFit llevan la etiqueta «Estimado». Sus nutrientes se calculan sumando ingredientes del catálogo y ajustando al peso final cocido y la porción. Pueden variar según los ingredientes y la preparación; aún no tienen revisión nutricionista.</AppText>
      <AppText tone="muted">Recetas chilenas, versión 1.0.0: formulaciones propias bajo CC0 1.0, disponibles para registro manual y excluidas de las minutas automáticas. La receta es de StrongerFit; USDA aporta los datos de sus ingredientes. Otros alimentos propios no verificados conservan su procedencia original.</AppText>
      <AppText tone="muted">Las estimaciones no reemplazan la orientación de un profesional de la salud.</AppText>
    </Card>
    <AppText variant="caption" tone="muted">Versión del catálogo: {FOOD_CATALOG_VERSION}</AppText>
  </Screen>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  link: { color: colors.brand, textDecorationLine: 'underline', paddingVertical: spacing.sm, minHeight: 44 },
});
