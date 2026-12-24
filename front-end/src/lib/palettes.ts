export const palettes = {
  "sell-room": { label: "Sell Room", light: "#ffbd90", dark: "#ac4d18" },
  monochrome: { label: "Black and white", light: "#ffffff", dark: "#242424" },
  "midnight-violet": { label: "Midnight violet", light: "#dda5dc", dark: "#763578" },
  grape: { label: "Grape", light: "#d8abfa", dark: "#703ba0" },
  indigo: { label: "Indigo", light: "#b0b8ff", dark: "#4645a3" },
  blue: { label: "Blue", light: "#9cc6ff", dark: "#1857a3" },
  "tonle-sap-blue": { label: "Tonle Sap blue", light: "#98d0ed", dark: "#126487" },
  "mekong-teal": { label: "Mekong teal", light: "#99dbd4", dark: "#126b67" },
  emerald: { label: "Emerald", light: "#8edeb6", dark: "#126344" },
  "cardamom-green": { label: "Cardamom green", light: "#b2dba3", dark: "#3c682b" },
  olive: { label: "Olive", light: "#c9d59e", dark: "#586425" },
  "duck-yellow": { label: "Duck yellow", light: "#ffda62", dark: "#775800" },
  saffron: { label: "Saffron", light: "#f9be76", dark: "#8a4e0e" },
  tangerine: { label: "Tangerine", light: "#ffb58e", dark: "#a6420c" },
  "angkor-sandstone": { label: "Angkor sandstone", light: "#e5c2ac", dark: "#794e37" },
  red: { label: "Red", light: "#ffafa8", dark: "#a92e32" },
  "lotus-pink": { label: "Lotus pink", light: "#f9b1cd", dark: "#963b65" },
  slate: { label: "Slate", light: "#c1ccd9", dark: "#4c5a6a" },
  stone: { label: "Stone", light: "#d1c8bd", dark: "#63584e" },
} as const;

export type Palette = keyof typeof palettes;

export const defaultPalette: Palette = "sell-room";
export const paletteOptions = Object.keys(palettes) as Palette[];
