# Code Style Guidelines

## Formatting

- Use 2 spaces for indentation (never tabs)
- Use semicolons at the end of every statement
- Prefer `const` over `let`; avoid `var`
- Use arrow functions for callbacks
- Single quotes for strings
- Trailing commas in multiline objects/arrays/functions
- Max line length ~100 characters
- Prettier config in `.prettierrc`

## Naming

- Classes: PascalCase (`GameState`, `BoardUI`, `Clock`, `NetworkManager`, `ChatManager`, `MoveListManager`)
- Functions/methods: camelCase (`makeMove`, `getTurnColor`, `sendMove`)
- Constants: UPPER_SNAKE_CASE (`COLOR`, `CHESS_VARIANTS`, `CHESS_MSG`, `DEFAULT_TIME_CONTROL`)
- Files: kebab-case (`game-state.js`, `board-ui.js`, `move-list.js`)

## Comments

- Use JSDoc-style `/** ... */` block comments for exported classes and functions
- Use one-line `//` comments for inline explanation only when non-obvious

## Imports

- ES module `import`/`export` syntax only
- Relative imports with `./` prefix and `.js` extension
- `type: "module"` in `package.json`
