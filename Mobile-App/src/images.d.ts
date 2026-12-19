// Metro registers bundled photographs as React Native image sources.
declare module '*.jpg' {
  const source: import('react-native').ImageRequireSource;
  export = source;
}
