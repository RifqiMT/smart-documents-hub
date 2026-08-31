# User Personas

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Aligned with source:** 31 August 2026  
**How to use:** Each persona maps to stories in [USER_STORIES.md](./USER_STORIES.md) and rows in the [traceability matrix](./TRACEABILITY.md). Personas are archetypes, not accounts in the database. The only seeded account is the demo operator (`demo@example.com`) used for local evaluation.

---

## Persona map

```mermaid
flowchart LR
  subgraph Desk
    Amina[P-OPS Amina]
    Luis[P-AP Luis]
    Priya[P-KYC Priya]
    Helen[P-LEAD Helen]
  end
  subgraph Field
    Noah[P-FLD Noah]
  end
  subgraph Platform
    Jordan[P-IT Jordan]
  end
  Amina --> Convert
  Amina --> Merge
  Amina --> Library
  Luis --> OCR
  Luis --> JSON[Extraction JSON]
  Priya --> OCR
  Priya --> Completeness
  Noah --> Camera
  Noah --> Convert
  Helen --> Stats
  Jordan --> API
  Jordan --> Docker
  Amina --> QNA[File Q&A]
  Amina --> Practice
  Luis --> QNA
  Priya --> QNA
  Priya --> Practice
```

---

## P-OPS — Amina Okonkwo, Document-Control Operator

| Attribute | Detail |
| --- | --- |
| **Persona ID** | P-OPS |
| **Name** | Amina Okonkwo |
| **Role** | Document-control operator, shared services |
| **Experience** | 6 years processing inbound mail, scans, and email attachments |
| **Primary devices** | 15-inch laptop, Chrome; occasional iPad |
| **Technical comfort** | High with office suites; low with developer tools |
| **Frequency** | Daily, 40–80 files |

### Context

Amina sits on a document-control desk. Couriers drop paper that is scanned to JPEG/PDF; vendors email `.docx` and `.xlsx`. Downstream systems want a single PDF packet or a Word file. She is measured on turnaround time and on whether the packet is complete and in the right order.

### Goals

- Convert photos and Office files to PDF without opening desktop Acrobat or LibreOffice herself.
- Merge a cover letter, a scan, and a spreadsheet export into one ordered packet.
- Keep a library of originals and outputs so she can re-download yesterday’s work.
- Filter the library by type, format, or OCR status when the list is long.
- When a file is ambiguous, write a brief and ask “Who is this addressed to?”
- Keep the display name on the rail accurate, and rotate the password from Settings without calling IT.

### Frustrations

- Desktop converters fail on HEIC from iPhones.
- Merge tools scramble page order.
- She has no view of whether yesterday’s OCR jobs were low-confidence.

### Jobs in this product

Convert, Merge, Library, Overview (recent jobs), Settings (profile and password), optional Q&A and practice after OCR.

### Success looks like

A three-file packet becomes one PDF in under a minute, downloadable from the library, with the job marked `completed` on Overview.

### Representative quote

> “I do not need another chatbot. I need the packet in the right order, as a PDF, before 10 a.m.”

---

## P-AP — Luis Ferreira, Accounts Payable Specialist

| Attribute | Detail |
| --- | --- |
| **Persona ID** | P-AP |
| **Name** | Luis Ferreira |
| **Role** | Accounts payable specialist |
| **Experience** | 4 years coding vendor invoices into the ERP |
| **Primary devices** | Desktop browser |
| **Technical comfort** | Spreadsheet-fluent; wary of “AI totals” |
| **Frequency** | Daily invoice and receipt batches |

### Context

Luis receives tax invoices and till receipts as PDF, PNG, and photo JPEG. He must capture vendor, invoice number, dates, totals, tax, and line items. He will not post a total he cannot see in the JSON next to the page.

### Goals

- Classify a file as invoice vs receipt vs statement automatically.
- Read vendor, invoice number, due date, currency, and total into labeled fields.
- Keep line items when the OCR layout supports `description / qty / amount`.
- Export JSON for a later ERP mapping exercise.
- Ask “What is the amount due?” only after he has glanced at the JSON.

### Frustrations

- OCR that returns a blob of text with no `Total`.
- Job descriptions classified as invoices because they contain the word “bill”.
- Missing unlabeled leftover that hid a second tax line.

### Jobs in this product

OCR, JSON copy/download, Q&A, Statistics (category mix, top fields).

### Success looks like

An invoice JPEG becomes category `invoice` with `Vendor`, `Invoice number`, and `Total` in `information`, plus `recognized_text` he can spot-check. Completeness is high enough that unlabeled leftover is short.

### Representative quote

> “If the total is wrong, I need the raw text still sitting in the JSON. Do not hide it.”

---

## P-KYC — Priya Mehta, Identity and KYC Reviewer

| Attribute | Detail |
| --- | --- |
| **Persona ID** | P-KYC |
| **Name** | Priya Mehta |
| **Role** | KYC / onboarding reviewer at a regulated firm |
| **Experience** | 8 years reviewing passports and national IDs |
| **Primary devices** | Locked-down laptop; no personal mobile for work files |
| **Technical comfort** | Policy-fluent; treats automation as assistive only |
| **Frequency** | Daily identity packs |

### Context

Priya reviews passports and ID cards. She needs MRZ-derived names, document numbers, nationality, dates, and a completeness signal. She will never treat classification as a legal determination. She may ask the file “What is the expiry date?” after OCR.

### Goals

- OCR passports including MRZ when the scan is readable.
- See `passport_number`, `full_name`, `nationality`, `date_of_birth`, `expiry_date`.
- Export JSON for the case file.
- Know when completeness is low so she re-scans.

### Frustrations

- Tools that throw away MRZ because it “looks like noise”.
- Language models that guess an expiry date.
- Shared API keys sitting in a `.env` on a jump box.

### Jobs in this product

OCR, document detail, JSON export, Q&A with grounded answers, Settings (her own Groq key).

### Success looks like

A passport scan classifies as `passport`, MRZ fields populate, completeness reflects captured tokens, and Q&A answers “The file does not say” when a field is absent.

### Representative quote

> “Assist me. Do not decide for the regulator.”

---

## P-FLD — Noah Brandt, Field Associate

| Attribute | Detail |
| --- | --- |
| **Persona ID** | P-FLD |
| **Name** | Noah Brandt |
| **Role** | Field associate / site coordinator |
| **Experience** | 2 years on client sites |
| **Primary devices** | iPhone and Android (Expo app) |
| **Technical comfort** | Mobile-native; will not SSH to a server |
| **Frequency** | Several captures per site visit |

### Context

Noah photographs notices, delivery notes, and whiteboards. He needs to convert a photo to PDF before he is back at the hotel Wi-Fi, or run OCR on a posted timetable. The API must be reachable on the LAN; the app must use the camera and photo library.

### Goals

- Capture with camera or pick from the library.
- Convert to PDF and share the output.
- Run OCR when he needs the text, not only the picture.
- Sign in once; keep the session in SecureStore.

### Frustrations

- Apps that only work on `localhost` from a physical phone.
- Lost tokens after an OS background-kill.
- Tiny type on a sunlit site.

### Jobs in this product

Mobile login, Convert, Merge, OCR, Library, Home stats snapshot, Q&A Practice mode, Settings (profile, password, Groq). He registers on the web if he needs a new account; the phone has login only.

### Success looks like

On a physical device pointed at `http://192.168.x.x:8000`, he captures a JPEG, converts to PDF, and opens the share sheet. CORS allows that origin.

### Representative quote

> “If I cannot use the camera, this is just a worse website.”

---

## P-LEAD — Helen Cho, Operations Lead

| Attribute | Detail |
| --- | --- |
| **Persona ID** | P-LEAD |
| **Name** | Helen Cho |
| **Role** | Operations lead, document processing |
| **Experience** | 12 years running shared-service desks |
| **Primary devices** | Browser, weekly stats review |
| **Technical comfort** | Dashboard-fluent; does not read Python |
| **Frequency** | Several times per week |

### Context

Helen does not process every file. She needs to know volume, mix, quality, and whether the desk is slower this week. She cares about OCR confidence buckets, completeness, processing time, job success, language-model adoption, and the 14-day activity line. Soft-deleted packets should still appear when she switches Statistics to Deleted or All.

### Goals

- See document count, storage, OCR jobs, average confidence and completeness.
- Spot a spike in `other` or `low` confidence.
- See which fields are actually landing (top fields).
- Switch Existing / Deleted / All without exporting CSV.
- Glance at recent job failures on Overview.

### Frustrations

- Vanity “AI accuracy” numbers with no formula.
- Stats that mix all tenants.
- Charts that do not match the operations calendar (she accepts a 14-day UTC window in 1.0.0).

### Jobs in this product

Statistics, Overview.

### Success looks like

She can answer “How many OCR jobs this fortnight, and what share were high confidence?” from `/app/stats` without exporting CSV.

### Representative quote

> “If confidence is a mystery meat number, I will ignore the dashboard.”

---

## P-IT — Jordan Hale, Workspace Integrator

| Attribute | Detail |
| --- | --- |
| **Persona ID** | P-IT |
| **Name** | Jordan Hale |
| **Role** | Internal tools engineer / integrator |
| **Experience** | 7 years Python and TypeScript services |
| **Primary devices** | MacBook, Docker, OpenAPI |
| **Technical comfort** | High |
| **Frequency** | Setup, then incident-driven |

### Context

Jordan deploys the stack, sets `SECRET_KEY`, `DATABASE_URL`, CORS, and storage, and may call the API from a script. He needs OpenAPI, health checks, a worker that scales, and documentation of limits.

### Goals

- Run Docker Compose for a production-shaped stack.
- Point the web app at the API.
- Understand job queue, storage keys, and encryption of Groq keys.
- Know what not to expose (Redis, default secrets, demo seed).

### Frustrations

- Undocumented environment variables.
- In-process OCR blocking Uvicorn under load with no mention of the worker.
- CORS that blocks Expo.

### Jobs in this product

README, `.env.example`, `/health`, `/docs`, Compose, guardrails.

### Success looks like

Compose is healthy; `GET /health` returns ok; a script can register, upload, and poll a job using the published API.

### Representative quote

> “Give me the contract, the limits, and the queue. I will not reverse-engineer the worker.”

---

## Anti-personas (not served in 1.0.0)

| Anti-persona | Why not |
| --- | --- |
| Unauthenticated public converter | Auth is required for upload and jobs |
| Multi-brand SaaS tenant admin | No organizations or roles |
| Data scientist training a layout model | No training set export product; JSON is operational |
| End customer e-signing a contract | No signature workflow |
| Attacker probing other users’ files | Isolation by `user_id` is a hard requirement, not a feature for them |

---

## Persona-to-capability matrix

| Capability | P-OPS | P-AP | P-KYC | P-FLD | P-LEAD | P-IT |
| --- | --- | --- | --- | --- | --- | --- |
| Register / sign in | P | P | P | S* | S | P |
| Convert | P | S | S | P | — | S |
| Merge | P | S | S | S | — | S |
| OCR + JSON | S | P | P | S | — | S |
| File brief / Q&A | S | S | P | — | — | S |
| Practice questions | S | S | S | S | — | S |
| Library | P | P | P | P | S | S |
| Statistics | S | S | S | — | P | S |
| Settings (profile / password / Groq) | P | P | P | P | S | P |
| Docker / API | — | — | — | — | — | P |

P = primary, S = secondary, — = not a job for this persona.  
\* P-FLD signs in on the phone (primary). Registration is web/API only; the Expo app has no register screen.
