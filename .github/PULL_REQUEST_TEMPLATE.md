## Summary

Describe the change and why it is needed.

## Type of Change

- [ ] Bug fix (non-breaking change that fixes an issue)
- [ ] New feature (non-breaking change that adds functionality)
- [ ] Security / cryptographic improvement
- [ ] Refactoring / documentation / CI

## Verification Checklist

- [ ] `cd backend && ruff check . && pytest -v` passes
- [ ] `cd frontend && npm run lint -- --max-warnings=0 && npx tsc --noEmit && npm run build` passes
- [ ] No secrets, `.env*`, keystores, or database files are committed
