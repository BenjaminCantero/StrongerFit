import { AppPressable } from './AppPressable';
import type { PropsWithChildren } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../../theme';
import { KeyboardAwareScrollView, KeyboardAvoider } from '../KeyboardAware';
import { AppText } from './AppText';

export function AppDialog({ title, visible, onClose, children }: PropsWithChildren<{
  title: string; visible: boolean; onClose: () => void;
}>) {
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      {/* El Modal es otra ventana en Android: necesita su propio provider para recibir los eventos del teclado. */}
      <KeyboardProvider>
      <KeyboardAvoider>
        <SafeAreaView style={styles.overlay}>
          <AppPressable accessibilityRole="button" accessibilityLabel="Cerrar diálogo" onPress={onClose} pressScale={false} style={StyleSheet.absoluteFill} />
          <View accessibilityViewIsModal role="dialog" aria-label={title} style={styles.panel}>
            <KeyboardAwareScrollView contentContainerStyle={styles.content}>
              <AppText variant="heading" accessibilityRole="header">{title}</AppText>
              {children}
            </KeyboardAwareScrollView>
          </View>
        </SafeAreaView>
      </KeyboardAvoider>
      </KeyboardProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.scrim },
  panel: { width: '100%', maxWidth: 400, maxHeight: '90%', borderRadius: radius.lg, backgroundColor: colors.canvas },
  content: { padding: spacing.xxl, gap: spacing.lg },
});
