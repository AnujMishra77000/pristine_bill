SHELL := /bin/bash

.PHONY: up down logs build migrate createsuperuser test lint format

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

build:
	docker compose build

migrate:
	docker compose exec django python manage.py migrate

createsuperuser:
	docker compose exec django python manage.py createsuperuser

test:
	docker compose exec django pytest -q
	docker compose exec fastapi pytest -q

lint:
	docker compose exec django ruff check .
	docker compose exec fastapi ruff check .
	docker compose exec frontend npm run lint

format:
	docker compose exec django ruff format .
	docker compose exec fastapi ruff format .
	docker compose exec frontend npm run format
