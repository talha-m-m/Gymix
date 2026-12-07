import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

interface Props {
  visible: boolean;
  placement: 'bottom' | 'center';
  onClose: () => void;
  onOpened: () => void;
  children: React.ReactNode;
}

export function AnimatedPopup({ visible, placement, onClose, onOpened, children }: Props) {
  const [mounted, setMounted] = useState(visible);
  const [shown, setShown] = useState(false);
  const handleShow = useCallback(() => setShown(true), []);
  const progress = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (visible && !mounted) {
      setMounted(true);
      return;
    }
    if (!mounted || !shown) return;

    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduceMotion ? 0 : visible ? 250 : 175,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (!finished) return;
      if (visible) {
        onOpened();
      } else {
        setShown(false);
        setMounted(false);
      }
    });
    return () => animation.stop();
  }, [mounted, onOpened, progress, reduceMotion, shown, visible]);

  const isSheet = placement === 'bottom';
  return (
    <Modal visible={mounted} transparent animationType="none"
      onShow={handleShow} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: 'height' })}
        style={[styles.container, isSheet ? styles.bottom : styles.center]}>
        <Animated.View style={[styles.backdrop, { opacity: progress }]}>
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View accessibilityViewIsModal pointerEvents={visible ? 'auto' : 'none'}
          style={[styles.panel, {
            opacity: progress,
            transform: [{ translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [reduceMotion ? 0 : isSheet ? 40 : 16, 0],
            }) }],
          }]}>
          <ScrollView style={styles.scroll} bounces={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.48)' },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', paddingHorizontal: 24 },
  panel: { flexShrink: 1 },
  scroll: { flexGrow: 0 },
});
