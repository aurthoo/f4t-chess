# TypeScript Guidelines

This project is written in TypeScript and compiles to JavaScript with `tsc`.

- Source lives in `src/` and compiles to `dist/` (`rootDir: src`, `outDir: dist`).
- `index.html` loads `dist/app.js`; e2e still uses the legacy root `app.js`/`lib/` runtime (see Architecture).
- Use `tsc` for type checking. Do not disable strict checks just to silence editor errors.
- Toolchain: TypeScript 6.0.3, ESLint 10 flat config with typescript-eslint 8.76, and Prettier 3.
  TypeScript 7.1.2 is the latest release, but typescript-eslint 8.76 rejects TS 7, so 6.0.3 is the
  newest version supported by the linter.
- Commands: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run check`.
- Keep `isolatedModules`/`verbatimModuleSyntax` happy: import types with `import type`.
- `noUncheckedIndexedAccess` is enabled; narrow `undefined` before using array or record index results.
