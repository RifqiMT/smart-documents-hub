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
.field-secret{display:flex;align-items:stretch;gap:.4rem;margin-top:.375rem}
.field-secret .field{margin-top:0;flex:1;min-width:0}
.field-secret-toggle{display:inline-flex;align-items:center;justify-content:center;gap:.35rem;flex-shrink:0;min-width:2.75rem;padding:0 .75rem;border:1px solid rgba(26,23,20,.15);border-radius:.5rem;background:#fff;color:var(--ink);font-size:.75rem;font-weight:600}
.app-rail{background:var(--rail);color:var(--paper)}
.rail-profile{position:relative;margin:0 .625rem .75rem;overflow:hidden;border-radius:1rem;background:var(--paper);color:var(--ink);box-shadow:0 1px 0 rgba(26,23,20,.04),0 10px 24px rgba(26,23,20,.14)}
.rail-profile::before{content:"";position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(to right,var(--stamp),var(--forest),rgba(155,44,44,.4))}
.rail-profile-signout{display:flex;width:100%;align-items:center;justify-content:center;gap:.5rem;border:1px solid rgba(26,23,20,.15);border-radius:.65rem;background:#fff;padding:.55rem .75rem;font-size:.875rem;font-weight:600;color:var(--ink);text-transform:none;letter-spacing:0}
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
