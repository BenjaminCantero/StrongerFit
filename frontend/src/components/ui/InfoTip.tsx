import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { colors, layout } from '../../theme';
import { AppButton } from './AppButton';
import { AppDialog } from './AppDialog';
import { AppPressable } from './AppPressable';
import { AppText } from './AppText';

// Ayuda breve junto a un dato: abre un diálogo con la explicación en lenguaje simple.
export function InfoTip({ title, body }: { title: string; body: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <AppPressable accessibilityRole="button" accessibilityLabel={`Qué es ${title}`} onPress={() => setOpen(true)} style={styles.hit}>
        <Ionicons name="information-circle-outline" size={18} color={colors.muted} />
      </AppPressable>
      <AppDialog title={title} visible={open} onClose={() => setOpen(false)}>
        <AppText>{body}</AppText>
        <AppButton label="Entendido" onPress={() => setOpen(false)} />
      </AppDialog>
    </>
  );
}

const styles = StyleSheet.create({
  hit: { width: layout.touchTarget, height: layout.touchTarget, alignItems: 'center', justifyContent: 'center' },
});
