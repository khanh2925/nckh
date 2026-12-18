// Entry point for Expo Snack. The local Expo Router route uses the same screen.
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Explorer from './src/indoor/Explorer';
export default function App() {
  return (
    <SafeAreaProvider>
      <Explorer />
    </SafeAreaProvider>
  );
}
