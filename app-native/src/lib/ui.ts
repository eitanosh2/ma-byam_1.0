// Shadows of the white design: a soft lift for the search pill, cards and floating buttons.
// RN needs both the iOS shadow* props and Android elevation; react-native-web turns shadow* into box-shadow.
export const SHADOW = {
  pill: { shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  card: { shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  float: { shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
} as const;
