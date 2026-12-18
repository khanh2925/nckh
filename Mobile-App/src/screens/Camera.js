import { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import Icon from '../Icon';
import { useApp, tick } from '../store';

// Màn m13: chỉ đường bằng camera. Bản thử chưa mở camera thật: nền hành lang vẽ phối cảnh, mũi tên chạy theo bước.
export default function Camera() {
  const ins = useSafeAreaInsets();
  const { route, stepAt, setStepAt, pop } = useApp();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1300, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, []);
  const steps = route?.plan.steps || [];
  const i = Math.min(stepAt, steps.length - 1);
  const st = steps[i];
  if (!st) return null;
  const turn = /right/.test(st.icon) ? 1 : /left/.test(st.icon) ? -1 : 0;

  return (
    <View className="absolute inset-0 bg-[#2b2d31]">
      {/* Hành lang phối cảnh giả lập ảnh camera */}
      <Svg className="absolute inset-0" width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#6b6e75" /><Stop offset="1" stopColor="#9a9da3" /></LinearGradient>
          <LinearGradient id="ceil" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#d9dade" /><Stop offset="1" stopColor="#b9bbc0" /></LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="390" height="844" fill="#8d9096" />
        <Path d="M0 0 L390 0 L240 330 L150 330 Z" fill="url(#ceil)" />
        <Path d="M0 844 L390 844 L240 430 L150 430 Z" fill="url(#floor)" />
        <Path d="M0 0 L150 330 L150 430 L0 844 Z" fill="#7a7d83" />
        <Path d="M390 0 L240 330 L240 430 L390 844 Z" fill="#83868c" />
        <Rect x="150" y="330" width="90" height="100" fill="#c8cace" />
      </Svg>

      {/* Chuỗi mũi tên trên sàn */}
      <View className="absolute left-0 right-0 items-center" style={{ bottom: 220, transform: [{ rotate: `${turn * 28}deg` }] }}>
        {[0, 1, 2].map((k) => (
          <Animated.View key={k} style={{ marginTop: -18, opacity: a.interpolate({ inputRange: [0, 0.33 * k, 0.33 * k + 0.2, 1], outputRange: [0.35, 0.35, 1, 0.35], extrapolate: 'clamp' }), transform: [{ scale: 1.25 - k * 0.22 }] }}>
            <Icon name="chevron-up" size={96} color="#155DFC" stroke={3} />
          </Animated.View>
        )).reverse()}
      </View>

      <Pressable className="absolute left-4 right-4 min-h-16 rounded-2xl bg-accent flex-row items-center gap-3 px-4" style={{ top: ins.top + 5 }} onPress={() => { tick(); if (i < steps.length - 1) setStepAt(i + 1); }}>
        <Icon name={st.icon} size={26} color="#fff" stroke={2.25} />
        <Text className="flex-1 text-[20px] font-semibold text-white" numberOfLines={2}>{st.text}</Text>
        <Text className="text-[15px] text-white/80">{i + 1}/{steps.length}</Text>
      </Pressable>

      <View className="absolute left-0 right-0 items-center gap-3" style={{ bottom: ins.bottom + 24 }}>
        <Text className="text-[15px] text-white/90">Giơ máy ngang tầm mắt, hướng về phía trước</Text>
        <Pressable className="h-12 px-5 rounded-full bg-white flex-row items-center gap-2" onPress={() => { tick(); pop(); }}>
          <Icon name="map" size={18} />
          <Text className="text-base font-semibold text-foreground">Về bản đồ</Text>
        </Pressable>
      </View>
    </View>
  );
}
