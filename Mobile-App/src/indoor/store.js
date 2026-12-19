// Lưu trên máy: điểm đã lưu, cài đặt, báo cáo sai đường chờ gửi.
import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (name) => 'indoormap/' + name;
export async function load(name, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key(name));
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}
export const save = (name, value) =>
  AsyncStorage.setItem(key(name), JSON.stringify(value)).catch(() => {});

export const defaults = { liftOnly: false, haptics: true, voice: false };
