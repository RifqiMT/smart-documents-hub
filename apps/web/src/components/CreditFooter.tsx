/** Product attribution. Visual rules: docs/DESIGN_GUIDELINES.md §5.11. */
import { Globe, Linkedin } from "lucide-react";

const CREDIT_LINKS = {
  linkedin: "https://www.linkedin.com/in/rifqi-tjahjono/",
  website: "https://rifqi-tjahyono.com/",
} as const;

export function CreditFooter() {
  return (
    <footer className="credit-footer">
      <p>Developed, managed, and maintained by Rifqi Tjahyono</p>
      <nav className="credit-footer-links" aria-label="Rifqi Tjahyono online">
        <a
          href={CREDIT_LINKS.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          title="LinkedIn"
          aria-label="Rifqi Tjahyono on LinkedIn"
        >
          <Linkedin size={16} strokeWidth={1.75} aria-hidden />
        </a>
        <a
          href={CREDIT_LINKS.website}
          target="_blank"
          rel="noopener noreferrer"
          title="Personal website"
          aria-label="Rifqi Tjahyono personal website"
        >
          <Globe size={16} strokeWidth={1.75} aria-hidden />
        </a>
      </nav>
    </footer>
  );
}
