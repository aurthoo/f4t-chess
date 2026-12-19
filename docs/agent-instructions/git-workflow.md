# Git Workflow Guidelines

## Commits

- Commit early and often with descriptive messages
- Branch naming: `feature/...`, `fix/...`, `chore/...`
- Use conventional commit prefixes where helpful (`feat:`, `fix:`, `docs:`, `chore:`)
- Never commit secrets or API keys
- Pull before pushing; resolve conflicts locally

## Tooling

- There are no git hooks yet. Run `npm run format` before committing and `npm run check` before pushing.
  CI runs lint and format checks on deploy.
