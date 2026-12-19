# Git Workflow Guidelines

## Commits
- Commit early and often with descriptive messages
- Branch naming: `feature/...`, `fix/...`, `chore/...`
- Use conventional commit prefixes where helpful (`feat:`, `fix:`, `docs:`, `chore:`)
- Never commit secrets or API keys
- Pull before pushing; resolve conflicts locally

## Tooling
- Husky + lint-staged run Prettier on staged files before commit
