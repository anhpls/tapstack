import { headers } from "next/headers";
import QRCode from "qrcode";

// the link the counter qr points at. uses whatever host we're on so it works in dev too
export async function joinLink(shopId: string) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "jointapstack.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/join/${shopId}`;
}

// a crisp svg qr, dark modules in ink
export function qrSvg(text: string, color = "#1E2B2A") {
  return QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: color, light: "#0000" } });
}
