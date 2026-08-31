# Security

Smart Documents Hub processes documents that often contain personal and financial data. Please treat reports and deployments accordingly.

## Supported baseline

Version 1.0.0 is a self-hosted workspace: JWT sessions, per-operator isolation, bcrypt passwords, display-name and password self-service, Fernet-wrapped Groq keys, CORS allow-list, upload allow-list and size cap. Details: [docs/GUARDRAILS.md](./docs/GUARDRAILS.md) §4.4 and [docs/TECH_GUIDELINES.md](./docs/TECH_GUIDELINES.md).

## Deploying safely

- Set a long random `SECRET_KEY`. Rotating it invalidates sessions and stored Groq keys.
- Set `DEMO_SEED=false` on any shared host.
- Do not expose Redis.
- Put TLS in front of the API.
- Restrict `CORS_ORIGINS` to real clients.
- Treat `STORAGE_DIR` and JSON downloads as sensitive.
- Soft delete removes stored bytes; OCR text and briefs remain in the database for statistics until a future purge exists.
- Password change requires the current password. Rotating `SECRET_KEY` still invalidates JWTs and stored Groq keys; it does not reset operator passwords.

The demo account `demo@example.com` / `demo1234` is for local evaluation only.

## Reporting

If you find a vulnerability (especially cross-operator document access, secret leakage, or path traversal in storage keys), report it privately to the maintainers of this repository. Do not open a public issue with exploit details.

## What this file is not

This is not a bug bounty program and not a SOC 2 report. Classification and language-model output are assistive; see business guardrails BG-01 and BG-02.
