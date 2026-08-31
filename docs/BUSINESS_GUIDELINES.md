# Business Guidelines

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Audience:** Product, operations leads, and anyone writing UX copy or support answers  
**Aligned with source:** 31 August 2026  
**Related:** [Guardrails](./GUARDRAILS.md) (binding limits), [PRD](./PRD.md), [Personas](./PERSONAS.md)

These guidelines describe **how the product is supposed to be operated and talked about**. Technical enforcement lives in the API; this file is for decisions that are commercial, ethical, or operational.

---

## 1. Who we serve

The paying or deploying organization is typically a **shared-services, finance, compliance, or field operations** team. The operator in the chair is one of the personas in PERSONAS.md. We do not position this version as:

- A consumer scanning novelty app.
- A replacement for an ERP, AMS, or e-signature platform.
- A legally certified identity-verification service.

---

## 2. Value exchange

The product earns its place on the desk when it **reduces tool-switching** (convert + merge + read + ask) and **leaves an inspectable artifact** (PDF or extraction JSON). It does not earn its place by sounding intelligent.

Support and marketing copy should name the jobs: convert, merge, OCR, classified JSON, optional grounded Q&A, practice questions, statistics.

---

## 3. Human remains responsible

| Situation | Product stance |
| --- | --- |
| Invoice total | Operator posts from JSON + page, not from a brief alone |
| Passport MRZ | KYC policy still requires human review |
| “The file does not say.” | Correct and preferred over a guess |
| Misclassified receipt as invoice | Operator uses `recognized_text` and category confidence; may re-run OCR |

Never instruct an operator to skip their control framework because “the model is sure.” Type confidence and OCR confidence are **quality signals**, not approvals.

---

## 4. Data handling (operational)

- Treat every upload as potentially containing personal data (P-KYC, P-AP).
- Prefer **soft delete** when a file should not remain on the desk; blobs are removed and the row stays for statistics. There is no restore API and no retention scheduler in this version.
- Do not paste Groq keys into chat tools or tickets.
- Do not use the demo account on a network you do not control.
- JSON downloads leave the workspace; the operator’s organization must treat them as documents in their own right.

The product does not currently offer DPA language, regional residency controls, or customer-managed encryption keys beyond `SECRET_KEY` on the deploy.

---

## 5. Language-model policy

- Groq is **opt-in per operator**.
- Keys are the operator’s (or their organization’s Groq account).
- Briefs omit unsupported facts; Q&A must not invent parties, dates, or amounts.
- One file per thread. Do not build “ask my whole library” without a PRD.
- Outage of Groq is a Q&A outage, not a convert/OCR outage. Communicate it that way.

---

## 6. Fair use of classification

Categories are an **index and a field template**, not a tax or immigration decision. Do not map `passport` automatically to a “verified identity” flag in a downstream system without a human step.

---

## 7. Support boundaries

In scope for product support:

- Login, upload limits, supported formats, job failures (`error_message`), CORS/LAN mobile setup, Compose health, profile and password change.

Out of scope:

- Teaching LibreOffice how to render a corrupted `.doc`.
- Groq account billing.
- Reconstructing a deleted blob (bytes are removed on soft delete).
- Interpreting a contract’s legal meaning.

---

## 8. Localization

UI and default OCR language pack are **English**. Other languages may appear in `languages` stats if `langdetect` fires, but Tesseract `eng` is the default pack. Do not claim full multilingual OCR without changing `OCR_LANGUAGES` and testing.

---

## 9. Pricing and packaging

There is no productized pricing. Deployments are self-hosted. Do not invent plan names in the UI.

Operators may update their own display name and password. That is self-service account hygiene, not a billing or SSO product.

---

## 10. Change communication

User-visible behavior changes (new category, new export target, new completeness formula) require:

1. Changelog entry.
2. Variables update if a field/formula changed.
3. Honest release notes: what operators will see on Statistics and in JSON.
