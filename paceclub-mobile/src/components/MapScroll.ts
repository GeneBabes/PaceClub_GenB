import { createContext } from "react";

// Prevent the parent page from taking a pinch or a vertical map drag.
export const MapScroll = createContext<(dragging: boolean) => void>(() => {});
