import Svg, { Path } from "react-native-svg";
import { colors } from "./theme";

const paths = {
  profile: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
  refresh: "M20 10a8 8 0 1 0 -2 7M20 4v6h-6",
  plus: "M12 4v16M4 12h16",
  search: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6",
  send: "M2 3l20 9-20 9 3-9ZM5 12h16",
  write: "M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M8 16l1-4L19 2l3 3-10 10Z",
  heart: "M12 21C10 19 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-8 11-10 13Z",
  more: "M4 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0M18 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0",
  expand: "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
  reply: "M10 5l-8 7 8 7v-5q8 0 12 6-1-11-12-11Z",
  smile: "M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M8 14q4 6 8 0M8 9h.5M15.5 9h.5",
  film: "M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2ZM3 8h18M8 3l3 5m3-5 3 5M10 12l5 2.5-5 2.5Z",
  down: "M5 9l7 7 7-7",
  globe: "M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20Z",
  check: "M4 12l5 5L20 6",
  menu: "M3 5h18M3 12h18M3 19h18",
  close: "M5 5l14 14M5 19L19 5",
  chevron: "M9 5l7 7-7 7",
  back: "M15 5l-7 7 7 7",
  arrow: "M5 19L19 5M5 5h14v14",
  home: "M3 10l9-8 9 8v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z",
  run: "M2 12h5l3-9 4 18 3-9h5",
  walk: "M4 12C1 5 6 1 9 4c2 2 1 6 0 8ZM5 15h4v1a2 2 0 0 1-4 0ZM15 16c-1-2-2-6 0-8 3-3 8 1 5 8ZM15 19h4v1a2 2 0 0 1-4 0Z",
  ride: "M8.5 17a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0M22.5 17a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0M12 18v-4l-4-3 4-5 4 4h4M17 4a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0",
  analytics: "M3 3v18h18M8 16v-5m5 5V5m5 11V8",
  community: "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0M17 4a4 4 0 0 1 0 7m1 4q4 1 4 6",
  feed: "M5 4h15v15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8h2m1-4v14M10 9h6m-6 4h6m-6 4h3",
  chat: "M21 11a9 9 0 0 1-13 8l-5 2 1-5a9 9 0 1 1 17-5Z",
  notifications: "M18 9a6 6 0 0 0-12 0c0 5-3 6-3 8h18c0-2-3-3-3-8M10 21q2 2 4 0",
  shield: "M12 2l8 3v6q0 7-8 11-8-4-8-11V5ZM8 12l3 3 5-6",
  trophy: "M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v6m-5 0h10",
  pin: "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0",
  clock: "M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 6v6h5",
  lock: "M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
  pause: "M6 4h3v16H6ZM15 4h3v16h-3Z",
  play: "M6 4l13 8-13 8Z",
  flag: "M5 22V4q3-2 7 0t8 0v10q-4 2-8 0t-7 0",
  locate: "M20 12a8 8 0 1 0-16 0 8 8 0 0 0 16 0M12 1v4m0 14v4M1 12h4m14 0h4M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0",
  gift: "M3 8h18v4H3ZM5 12v9h14v-9m-7-4v13M12 8C2 8 6-4 12 8c10 0 6-12 0 0",
  phone: "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM11 18h2",
  record: "M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0",
};

export type IconName = keyof typeof paths;
export function Icon({ name, size = 20, color = colors.ink, filled = false }: {
  name: IconName; size?: number; color?: string; filled?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={paths[name]} stroke={color} strokeWidth={1.8}
        strokeLinecap="round" strokeLinejoin="round" fill={filled ? color : "none"} />
    </Svg>
  );
}
