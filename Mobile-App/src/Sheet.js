import { useEffect, useImperativeHandle, forwardRef, useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS } from 'react-native-reanimated';
import { C, sheetShadow } from './theme';

// Sheet đáy kéo được, hai nấc: thu gọn (chỉ phần đầu) và mở rộng (~60% màn hình).
const SPRING = { damping: 28, stiffness: 280, mass: 0.9 };

const Sheet = forwardRef(function Sheet({ bottom, header, children, onSnap }, ref) {
  const { height: H } = useWindowDimensions();
  const fullH = Math.round(H * 0.62);
  const [headH, setHeadH] = useState(150);
  const closedY = Math.max(0, fullH - headH);
  const y = useSharedValue(closedY);
  const start = useSharedValue(0);
  const open = useSharedValue(0);

  useEffect(() => {
    y.value = withSpring(open.value ? 0 : closedY, SPRING);
  }, [closedY]);

  const snap = (toOpen) => {
    'worklet';
    open.value = toOpen ? 1 : 0;
    y.value = withSpring(toOpen ? 0 : closedY, SPRING);
    if (onSnap) runOnJS(onSnap)(toOpen);
  };

  useImperativeHandle(ref, () => ({ collapse: () => snap(false), expand: () => snap(true) }), [closedY]);

  const pan = Gesture.Pan()
    .activeOffsetY([-6, 6])
    .onStart(() => { start.value = y.value; })
    .onUpdate((e) => {
      const n = start.value + e.translationY;
      y.value = n < 0 ? n * 0.2 : n > closedY ? closedY + (n - closedY) * 0.2 : n;
    })
    .onEnd((e) => {
      const toOpen = e.velocityY < -400 ? true : e.velocityY > 400 ? false : y.value < closedY / 2;
      snap(toOpen);
    });

  const tap = Gesture.Tap().onEnd((e, ok) => { if (ok && e.y < 24) snap(!open.value); });

  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <Animated.View style={[s.sheet, sheetShadow, { bottom, height: fullH }, st]}>
        <View onLayout={(e) => setHeadH(Math.round(e.nativeEvent.layout.height))}>
          <View style={s.grab} />
          {header}
        </View>
        <View style={s.body}>{children}</View>
      </Animated.View>
    </GestureDetector>
  );
});

export default Sheet;

const s = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, backgroundColor: C.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 16, overflow: 'hidden' },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: C.grab, marginTop: 6, marginBottom: 10 },
  body: { flex: 1 },
});
