# Contributing to IskorWrapped?

## Commit Naming Convention

All commits follow **Conventional Commits**:

```text
<type>(<optional-scope>): <short imperative summary>
```

### Allowed Types
- `feat` — New feature or user-facing capability
- `fix` — Bug fix
- `refactor` — Code restructuring without behavior change
- `style` — Visual styling, layout, or typography updates
- `docs` — Documentation, changelog, or license updates
- `data` — Dataset rebuild, provenance, or validation updates
- `perf` — Performance or bundle optimization
- `test` — Verification or test additions
- `chore` — Tooling, git hooks, or repository maintenance
- `ci` — Build or Cloudflare Pages deployment configuration

### Optional Scopes
`story`, `explorer`, `method`, `privacy`, `data`, `audio`, `deploy`

### Enable Local Commit Guardrails
```bash
git config core.hooksPath .githooks
git config commit.template .gitmessage
```

## Pre-Push Verification
```bash
python scripts/validate_places_data.py
npm run build
```
