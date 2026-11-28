.DEFAULT_GOAL := help
.PHONY: help dev build test lint check install
vault ?= <vault>
export MINDMAP_STUDIO_VAULT := $(value vault)
help:
	@node scripts/install-vault.mjs --help
dev:
	pnpm run dev
build:
	pnpm run build
test:
	pnpm test
lint:
	pnpm run lint
check:
	pnpm run check:gates
install:
	node scripts/install-vault.mjs
