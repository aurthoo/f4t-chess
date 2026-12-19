# Testing Guidelines

## Framework

- Node.js built-in `node:test` + `node:assert/strict`
- Test files live in `test/` with `.test.js` suffix
- Run tests with `npm test` (`node --test`)

## Conventions

- Each test file imports from `../lib/...` directly
- Mock browser globals where needed (e.g. `globalThis.window` in `network-clock.test.js`)
- Keep tests focused on one behavior per `test()` block
- Use `t.after()` for cleanup (stop clocks, etc.)
