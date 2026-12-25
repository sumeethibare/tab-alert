## Summary

<!-- Briefly describe what this PR changes and why. -->

## Type of Change

- [ ] Bug fix
- [ ] New feature
- [ ] Documentation / repository hygiene
- [ ] Refactor / internal tooling
- [ ] Breaking change

## Related Issues

<!-- e.g. Closes #123 -->

## Checklist

- [ ] Kept `tab-alert` zero-dependency at runtime
- [ ] Preserved SSR safety (no `window` / `document` access during module init or SSR)
- [ ] Preserved `prefers-reduced-motion` default behavior and no `Notification` permission requests
- [ ] Added or updated Vitest tests under `tests/` (if behavior changed)
- [ ] Updated `README.md` / `CHANGELOG.md` (if public API or behavior changed)
- [ ] Passed locally:
  - [ ] `npm run typecheck`
  - [ ] `npm run build`
  - [ ] `npm test`
