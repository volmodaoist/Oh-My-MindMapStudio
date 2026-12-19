.DEFAULT_GOAL := help
.PHONY: help dev build test lint check install
ifneq ($(origin vault),undefined)
export MINDMAP_STUDIO_VAULT := $(value vault)
endif
help:
	@node scripts/build/install-vault.mjs --help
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
	node scripts/build/install-vault.mjs
