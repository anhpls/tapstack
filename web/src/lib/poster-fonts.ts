import {
  Bricolage_Grotesque, Fraunces, Caveat, Space_Grotesk, Archivo_Black, Bebas_Neue, Syne,
  Playfair_Display, DM_Serif_Display, Instrument_Serif, Permanent_Marker, Pacifico,
} from "next/font/google";

// only the poster pages load these, so the dashboard stays light
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "800"], variable: "--font-bricolage" });
const fraunces = Fraunces({ subsets: ["latin"], weight: ["400", "600", "900"], variable: "--font-fraunces" });
const caveat = Caveat({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-caveat" });
const space = Space_Grotesk({ subsets: ["latin"], weight: ["700"], variable: "--font-space" });
const archivo = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--font-archivo" });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });
const syne = Syne({ subsets: ["latin"], weight: ["800"], variable: "--font-syne" });
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["800"], variable: "--font-playfair" });
const dmserif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--font-dmserif" });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-instrument" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-marker" });
const pacifico = Pacifico({ subsets: ["latin"], weight: "400", variable: "--font-pacifico" });

export const posterFonts = [bricolage, fraunces, caveat, space, archivo, bebas, syne, playfair, dmserif, instrument, marker, pacifico]
  .map((f) => f.variable)
  .join(" ");
