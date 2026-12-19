import React from 'react';
import { Image, View, StyleSheet } from 'react-native';

// Isolate the image's intrinsic size from the row, which grows with the text.
export default function BannerPhoto({ source }) {
  if (!source) return null;
  return (
    <View style={styles.frame}>
      <Image source={source} style={styles.photo} resizeMode="cover" accessible={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '37%', alignSelf: 'stretch', minHeight: 76, overflow: 'hidden' },
  photo: { position: 'absolute', width: '100%', height: '100%' },
});
