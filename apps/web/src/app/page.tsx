import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  FileOutput,
  GraduationCap,
  Layers,
  MessageSquareText,
  ScanText,
  Upload,
} from "lucide-react";
import { CreditFooter } from "@/components/CreditFooter";

const steps = [
  { n: "01", title: "Upload", body: "Drop images, Office files, or PDFs onto the desk.", icon: Upload },
  { n: "02", title: "Process", body: "Convert formats, merge packets, or extract structured JSON.", icon: FileOutput },
  { n: "03", title: "Read", body: "Ask about the file, or drill its topics until they stick.", icon: MessageSquareText },
];

const capabilities = [
  {
    kicker: "01",
    title: "Convert documents",
    body: "JPEG, PNG, Word, Excel and PowerPoint become PDF. PDFs export to Word, text, HTML, Excel, PowerPoint or images.",
    icon: FileOutput,
  },
  {
    kicker: "02",
    title: "Merge on demand",
    body: "Combine Word, PNG, JPG and PDF sources into a single, ordered packet without desktop tools.",
    icon: Layers,
  },
  {
    kicker: "03",
    title: "OCR that classifies",
    body: "Extract text from passports, invoices, bank statements, receipts, business cards, mail and training packs, then label the document type.",
    icon: ScanText,
  },
  {
    kicker: "04",
    title: "Ask about a file",
    body: "Write a brief of an imported document, then ask about the people, dates, and obligations it contains.",
    icon: MessageSquareText,
  },
  {
    kicker: "05",
    title: "Master the material",
    body: "Generate practice questions from an imported file and drill its topics until you can answer them from memory.",
    icon: GraduationCap,
  },
  {
    kicker: "06",
    title: "Operational statistics",
    body: "Confidence, completeness, language mix, category volume and processing time — ready for operations review.",
    icon: BarChart3,
  },
];

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="sticky top-0 z-20 border-b border-ink/10 bg-paper/90 backdrop-blur-md">
        <div className="page-shell flex items-center justify-between py-3.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em]">Smart Documents Hub</p>
          <nav className="flex items-center gap-4 text-sm md:gap-6">
            <Link href="/login" className="font-medium hover:underline">
              Sign in
            </Link>
            <Link href="/register" className="btn-ink px-4 py-2">
              Open workspace
            </Link>
          </nav>
        </div>
      </header>

      <section className="page-shell grid gap-8 py-10 md:grid-cols-[1.15fr_0.85fr] md:gap-10 md:py-16 lg:py-20">
        <div className="animate-rise">
          <p className="kicker">Document intelligence</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl lg:text-7xl">
            Convert, merge, and read every page you receive.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-ink/75 md:text-lg">
            A single workspace for turning images and office files into PDF, stitching packets
            together, and extracting structured facts with OCR — built as a FastAPI core with a
            Next.js console and Expo mobile clients.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="btn-stamp px-5 py-3">
              Start processing
            </Link>
            <Link href="/login" className="btn-ghost px-5 py-3">
              Use demo account
            </Link>
          </div>
        </div>
        <aside className="card animate-rise p-6 md:self-start" style={{ animationDelay: "80ms" }}>
          <p className="card-kicker">Accepted sources</p>
          <ul className="mt-5 space-y-3 text-sm leading-6">
            <li className="border-b border-rule/80 pb-3">Images — jpeg, jpg, png, bmp, tiff, heif/heic, webp, gif</li>
            <li className="border-b border-rule/80 pb-3">Office — docx, xlsx, pptx, plus legacy and OpenDocument</li>
            <li className="border-b border-rule/80 pb-3">Packets — merge Word / PNG / JPG / PDF into one file</li>
            <li>OCR targets — passport, invoice, statement, receipt, card, mail</li>
          </ul>
          <p className="mt-6 border-t border-rule pt-4 text-xs text-ink/60">
            Demo login: demo@example.com / demo1234
          </p>
        </aside>
      </section>

      <section className="border-y border-ink/10 bg-white/40">
        <div className="page-shell grid gap-6 py-8 sm:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <article key={step.n} className="flex items-start gap-4">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper">
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stamp">{step.n}</p>
                  <h2 className="mt-1 text-lg font-bold tracking-tight">{step.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink/65">{step.body}</p>
                </div>
                {index < steps.length - 1 ? (
                  <ArrowRight size={16} className="mt-3 hidden shrink-0 text-ink/20 sm:block" />
                ) : null}
              </article>
            );
          })}
        </div>
      </section>

      <section>
        <div className="page-shell grid gap-5 py-10 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.kicker} className="card card-hover group relative p-5">
                <span className="card-accent opacity-0 transition duration-200 group-hover:opacity-100" />
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-paper text-stamp ring-1 ring-ink/10">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-stamp">{item.kicker}</p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight">{item.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-ink/70">{item.body}</p>
              </article>
          );
        })}
        </div>
      </section>
      <CreditFooter />
    </main>
  );
}
