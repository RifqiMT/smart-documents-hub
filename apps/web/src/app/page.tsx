import Link from "next/link";

const capabilities = [
  {
    kicker: "01",
    title: "Convert documents",
    body: "JPEG, PNG, Word, Excel and PowerPoint become PDF. PDFs export to Word, text, HTML, Excel, PowerPoint or images.",
  },
  {
    kicker: "02",
    title: "Merge on demand",
    body: "Combine Word, PNG, JPG and PDF sources into a single, ordered packet without desktop tools.",
  },
  {
    kicker: "03",
    title: "OCR that classifies",
    body: "Extract text from passports, invoices, bank statements, receipts, business cards, mail and training packs, then label the document type.",
  },
  {
    kicker: "04",
    title: "Ask about a file",
    body: "Write a brief of an imported document, then ask about the people, dates, and obligations it contains.",
  },
  {
    kicker: "05",
    title: "Master the material",
    body: "Generate practice questions from an imported file and drill its topics until you can answer them from memory.",
  },
  {
    kicker: "06",
    title: "Operational statistics",
    body: "Confidence, completeness, language mix, category volume and processing time — ready for operations review.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-paper text-ink">
      <header className="flex items-center justify-between border-b border-ink/10 px-6 py-4 md:px-10">
        <p className="text-xs uppercase tracking-[0.28em]">Smart Documents Hub</p>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/login">Sign in</Link>
          <Link href="/register" className="bg-ink px-4 py-2 text-paper">
            Open workspace
          </Link>
        </nav>
      </header>

      <section className="grid gap-12 px-6 py-16 md:grid-cols-[1.2fr_0.8fr] md:px-10 md:py-24">
        <div>
          <p className="text-stamp text-xs uppercase tracking-[0.28em]">Document intelligence</p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[1.05] md:text-7xl">
            Convert, merge, and read every page you receive.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/75">
            A single workspace for turning images and office files into PDF, stitching packets
            together, and extracting structured facts with OCR — built as a FastAPI core with a
            Next.js console and Expo mobile clients.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href="/register" className="bg-stamp px-5 py-3 text-sm font-medium text-paper">
              Start processing
            </Link>
            <Link href="/login" className="border border-ink px-5 py-3 text-sm">
              Use demo account
            </Link>
          </div>
        </div>
        <aside className="border border-ink/15 bg-white p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-ink/50">Accepted sources</p>
          <ul className="mt-4 space-y-2 text-sm leading-6">
            <li>Images — jpeg, jpg, png, bmp, tiff, heif/heic, webp, gif</li>
            <li>Office — docx, xlsx, pptx, plus legacy and OpenDocument</li>
            <li>Packets — merge Word / PNG / JPG / PDF into one file</li>
            <li>OCR targets — passport, invoice, statement, receipt, card, mail</li>
          </ul>
          <p className="mt-6 border-t border-rule pt-4 text-xs text-ink/60">
            Demo login: demo@example.com / demo1234
          </p>
        </aside>
      </section>

      <section className="border-t border-ink/10 px-6 py-16 md:px-10">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((item) => (
            <article key={item.kicker} className="border-t border-ink pt-4">
              <p className="text-xs tracking-[0.2em] text-stamp">{item.kicker}</p>
              <h2 className="mt-3 font-serif text-2xl">{item.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">{item.body}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
