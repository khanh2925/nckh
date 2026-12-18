import './global.css';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { Uniwind } from 'uniwind';
import { AppProvider, useApp, tick, ON_MAP } from './src/store';
import TabBar from './src/TabBar';
import BanDoTang from './src/screens/BanDoTang';
import TimTrongGa from './src/screens/TimTrongGa';
import ChonDiaDiem from './src/screens/ChonDiaDiem';
import TimDiaDiem from './src/screens/TimDiaDiem';
import ThongTin from './src/screens/ThongTin';
import QuetQR from './src/screens/QuetQR';
import DinhVi from './src/screens/DinhVi';
import ChonTrenBanDo from './src/screens/ChonTrenBanDo';
import ChiTiet from './src/screens/ChiTiet';
import XemTuyen from './src/screens/XemTuyen';
import DangDi from './src/screens/DangDi';
import Camera from './src/screens/Camera';
import HanhTrinh from './src/screens/HanhTrinh';
import QuyTrinh from './src/screens/QuyTrinh';
import DoiNoi from './src/screens/DoiNoi';
import CaiDat from './src/screens/CaiDat';

// Bản đồ chỉ có giao diện sáng; không theo chế độ tối của máy.
Uniwind.setTheme('light');

// Màn phủ lên trên (theo tên trong chồng màn).
const SCREENS = {
  venue: ChonDiaDiem, venueSearch: TimDiaDiem, info: ThongTin, qr: QuetQR, locate: DinhVi, pick: ChonTrenBanDo,
  detail: ChiTiet, route: XemTuyen, go: DangDi, camera: Camera, journeyStart: HanhTrinh, swap: DoiNoi,
  settingsPage: CaiDat,
};

// Bản thử giao diện app khách (ver2). Chỉ có giao diện, dữ liệu mock, chưa gọi backend.
function Shell() {
  const ins = useSafeAreaInsets();
  const tabBarHeight = 49 + ins.bottom;
  const { tab, setTab, stack, pop, code, showPlace, toast, fade } = useApp();
  const top = stack[stack.length - 1];
  const mapOnTop = top && ON_MAP.has(top.name);

  const onTab = (key) => { tick(); setTab(key); };

  return (
    <View style={s.fill}>
      <StatusBar style={top?.name === 'qr' || top?.name === 'camera' ? 'light' : 'dark'} />
      <BanDoTang tabBarHeight={tabBarHeight} />
      {tab === 'journey' && !mapOnTop && <QuyTrinh />}
      {tab === 'settings' && !mapOnTop && <CaiDat inTab onBack={() => setTab('map')} />}
      {!top && <TabBar value={tab} onChange={onTab} bottomInset={ins.bottom} />}
      {stack.map((r, i) => {
        // Chỉ vẽ màn trên cùng, cộng màn toàn trang ngay dưới nó (để lùi về không bị nháy).
        if (i < stack.length - 1) return null;
        if (r.name === 'search') {
          return <TimTrongGa key={i} building={code} onClose={pop} onPick={(p) => { pop(); showPlace(p); }} />;
        }
        const Screen = SCREENS[r.name];
        return Screen ? (
          <View key={`${r.name}-${i}`} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <Screen params={r.params} />
          </View>
        ) : null;
      })}
      <Animated.View pointerEvents="none" style={[s.toast, { top: ins.top + 128, opacity: fade }]}>
        <Text style={s.toastText}>{toast}</Text>
      </Animated.View>
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <HeroUINativeProvider>
          <AppProvider>
            <Shell />
          </AppProvider>
        </HeroUINativeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#fff', overflow: 'hidden' },
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: '88%', backgroundColor: 'rgba(29,29,31,0.92)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  toastText: { color: '#fff', fontSize: 15, fontWeight: '500', textAlign: 'center' },
});
