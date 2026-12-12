import { Platform, ScrollView, StyleSheet, View, type ScrollViewInstance, type ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView as NativeKeyboardAwareScrollView } from 'react-native-keyboard-controller';
import type { Ref } from 'react';

// Teclado en pantallas con formularios. Android 15+ (edge-to-edge obligatorio en SDK 58) ya
// no redimensiona la ventana con `adjustResize`, así que el teclado tapa el contenido.
// react-native-keyboard-controller (KeyboardProvider en el layout raíz) lee los insets reales
// del teclado en nativo y KeyboardAwareScrollView desplaza el campo enfocado `bottomOffset`
// por encima de él, con el header del Stack ya descontado. Esto reemplaza al
// KeyboardAvoidingView de RN, cuyo cálculo de solapamiento mezclaba coordenadas relativas y
// absolutas y quedaba corto por el alto del header.
// En web el navegador gestiona el teclado: se usa el ScrollView simple de RN.
const isNative = Platform.OS !== 'web';

// Contenedor sin lógica de teclado (se mantiene para no tocar a los consumidores).
export function KeyboardAvoider({ children, style }: Pick<ScrollViewProps, 'children'> & { style?: ScrollViewProps['style'] }) {
  return <View style={[styles.fill, style]}>{children}</View>;
}

export function KeyboardAwareScrollView({ ref, ...props }: ScrollViewProps & { ref?: Ref<ScrollViewInstance> }) {
  const keyboardDismissMode = Platform.OS === 'ios' ? 'interactive' : 'on-drag';
  if (!isNative) return <ScrollView ref={ref} keyboardShouldPersistTaps="handled" keyboardDismissMode={keyboardDismissMode} {...props} />;
  // La librería expone una instancia de ScrollView (scrollTo, etc.), compatible con `ScrollViewInstance`.
  return <NativeKeyboardAwareScrollView ref={ref as Ref<never>} bottomOffset={24} keyboardShouldPersistTaps="handled"
    keyboardDismissMode={keyboardDismissMode} {...props} />;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
