.DEFAULT_GOAL := help
.PHONY: help dev build test lint check install
vault ?= ~/Nutstore Files/我的坚果云/云笔记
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
