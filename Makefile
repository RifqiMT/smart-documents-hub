.PHONY: api web mobile install up down

install:
	python3 -m venv apps/api/.venv
	. apps/api/.venv/bin/activate && pip install -r apps/api/requirements.txt
	cd apps/web && npm install
	cd apps/mobile && npm install

api:
	cd apps/api && . .venv/bin/activate && mkdir -p data/storage && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

web:
	cd apps/web && npm run dev

mobile:
	cd apps/mobile && npm start

up:
	docker compose up --build

down:
	docker compose down
