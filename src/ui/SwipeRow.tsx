import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from './Icon';
import { C } from './theme';

// Deslizar a linha para a direita conclui (mercado, tarefas). Soltar antes do limiar volta ao lugar;
// com reduced motion o gesto continua, sem a animação de retorno.
export function SwipeRow({ onSwipe, children, label = 'Concluir' }: {
  onSwipe: () => void; children: ReactNode; label?: string;
}) {
  const x = useSharedValue(0);
  const reduzido = useReducedMotion();
  const pan = Gesture.Pan()
    .activeOffsetX(18)
    .failOffsetY([-14, 14])
    .onUpdate(e => { x.set(Math.max(0, Math.min(120, e.translationX))); })
    .onEnd(e => {
      if (e.translationX > 72 || e.velocityX > 800) {
        x.set(reduzido ? 0 : withTiming(120, { duration: 140 }));
        runOnJS(onSwipe)();
        if (!reduzido) x.set(withTiming(0, { duration: 200 }));
      } else {
        x.set(reduzido ? 0 : withTiming(0, { duration: 160 }));
      }
    });
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const fundo = useAnimatedStyle(() => ({ opacity: Math.min(1, x.get() / 72) }));
  return (
    <View style={{ position: 'relative' }}>
      <Animated.View style={[{
        position: 'absolute', left: 0, top: 0, bottom: 0, width: 120, borderRadius: 14,
        backgroundColor: C.okSoft, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 6,
      }, fundo]}>
        <Icon name="check" size={18} color={C.ok} />
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={anim} accessibilityLabel={label}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}
