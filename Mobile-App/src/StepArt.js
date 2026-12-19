import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { stepPhotos } from './indoor/scenes';

export default function StepArt({ step }) {
  const source = stepPhotos[step];
  return source ? <Image source={source} style={styles.photo} resizeMode="cover" accessible={false} /> : null;
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: '100%' },
});
