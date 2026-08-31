# Contributing

Thank you for working on Smart Documents Hub. This repository ships a product, not a pile of scripts. Please keep the documentation set honest.

## Before you change behavior

1. Read [docs/GUARDRAILS.md](./docs/GUARDRAILS.md). If your change fights a guardrail, amend the guardrail in the same pull request or stop.
2. Read [docs/TECH_GUIDELINES.md](./docs/TECH_GUIDELINES.md) for where code belongs.
3. If you add or rename a field, formula, color, or endpoint, update:
   - Source (schema `description`, UI copy)
   - [docs/VARIABLES.md](./docs/VARIABLES.md) when a variable is involved
   - [docs/TRACEABILITY.md](./docs/TRACEABILITY.md) when a requirement is involved
   - [CHANGELOG.md](./CHANGELOG.md) under Unreleased

## Development

Follow the root [README.md](./README.md) for local and Docker setup. API tests:

```bash
cd apps/api
source .venv/bin/activate   # if you created the venv there
python -m pytest tests
```

Auth profile and password coverage lives in `tests/test_auth.py`.

## Pull requests

- Prefer small, reviewable changes (convert vs OCR vs docs).
- Do not commit `.env`, storage blobs, `.next`, or databases.
- Do not weaken `user_id` filters, CORS, or key encryption “for convenience.”
- Match the documentary UI: paper, ink, stamp, rounded cards with a light lift.

## Documentation standard

[docs/DOCUMENTATION_STANDARD.md](./docs/DOCUMENTATION_STANDARD.md) lists required files and the variable-catalog table shape.
