import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { StyleRecovery } from "@/components/StyleRecovery";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-ui",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Helvetica", "Arial", "sans-serif"],
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: "Smart Documents Hub",
  description:
    "Convert, merge, and read inbound documents. OCR with classification, extraction JSON, optional file Q&A, and workspace statistics.",
};

export const viewport: Viewport = {
  themeColor: "#EFE7D9",
  colorScheme: "light",
};

/**
 * Critical shell CSS (inline) so a late/missing CSS chunk does not flash
 * Times New Roman on white, and the mobile drawer stays off-canvas.
 * Full Tailwind still comes from globals.css.
 */
const CRITICAL_CSS = `
:root{--paper:#efe7d9;--ink:#1a1714;--stamp:#9b2c2c;--forest:#1f4d3a;--rule:#d6cbb8;--rail:#221e1a;--font-ui:Manrope,ui-sans-serif,system-ui,sans-serif}
html{background:var(--paper)}
body{margin:0;min-height:100vh;background:var(--paper);color:var(--ink);font-family:var(--font-ui);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
button{font:inherit;cursor:pointer}
.app-rail{background:var(--rail);color:var(--paper)}
@media (max-width:1023px){
  .app-rail[data-open="false"]{position:fixed;inset:0 auto 0 0;width:min(18rem,86vw);transform:translateX(-105%);visibility:hidden}
  .app-rail[data-open="true"]{position:fixed;inset:0 auto 0 0;width:min(18rem,86vw);transform:none;visibility:visible;z-index:50}
}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={manrope.variable} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />
      </head>
      <body className={`${manrope.className} antialiased`} suppressHydrationWarning>
        <StyleRecovery />
        {children}
      </body>
    </html>
  );
}
