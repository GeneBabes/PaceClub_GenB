import { createContext, memo, useContext } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";

export const colors = {
  canvas: "#100912",
  surface: "#382335",
  glass: "#2a1526c9",
  light: "#ffffff0e",
  border: "#ffdbf129",
  ink: "#fff6fc",
  muted: "#d1bccc",
  dark: "#2e1027",
  field: "#170d18a8",
  fieldBorder: "#ffdef043",
  success: "#99ebbc",
  warning: "#ffdb99",
  danger: "#ffb2b7",
  dangerBg: "#e8506226",
};

export const rose = {
  accent: "#ffbce7", primary: "#fba6dc", glow: "#9e4178", tint: "#9e41784a",
};
export const sunrise = {
  accent: "#ffcca1", primary: "#ffb888", glow: "#a04a2f", tint: "#a04a2f55",
};
export const ThemeContext = createContext(rose);
export const useTheme = () => useContext(ThemeContext);
export const display = Platform.select({ ios: "Georgia", default: "serif" });

// The glow stays fixed behind the scrollable, translucent surfaces.
export const Backdrop = memo(function Backdrop() {
  const { glow } = useTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="sky" cx="24%" cy="-14%" rx="98%" ry="58%">
            <Stop stopColor={glow} stopOpacity={0.9} offset="0" />
            <Stop stopColor={glow} stopOpacity={0} offset="1" />
          </RadialGradient>
          <RadialGradient id="edge" cx="100%" cy="28%" rx="70%" ry="48%">
            <Stop stopColor={glow} stopOpacity={0.26} offset="0" />
            <Stop stopColor={glow} stopOpacity={0} offset="1" />
          </RadialGradient>
          <RadialGradient id="base" cx="6%" cy="90%" rx="85%" ry="45%">
            <Stop stopColor="#46213b" stopOpacity={0.4} offset="0" />
            <Stop stopColor="#46213b" stopOpacity={0} offset="1" />
          </RadialGradient>
        </Defs>
        {["sky", "edge", "base"].map(id => (
          <Rect key={id} width="100%" height="100%" fill={`url(#${id})`} />
        ))}
      </Svg>
    </View>
  );
});

export function Brand() {
  const { primary } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <Svg width={30} height={27} viewBox="0 0 36 32">
        <Path d="M18 5h13M10 16h16M4 27h13" stroke={primary} strokeWidth={5} strokeLinecap="round" />
      </Svg>
      <Text style={{ fontSize: 25, letterSpacing: -1, fontWeight: "800", color: colors.ink }}>
        PaceClub<Text style={{ color: primary }}>.</Text>
      </Text>
    </View>
  );
}
