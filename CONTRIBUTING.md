# Contributing to tab-alert

Thank you for considering contributing to `tab-alert`, maintained by **isuh & co**!

Repository: <https://github.com/sumeethibare/tab-alert>

## Development Setup

CI runs type-checking, build, and tests on Node.js **22**, **24**, and **26** (while the package itself targets `>=18.0.0` for consumers).

```bash
npm install
npm run typecheck
npm run build
npm test
```

## Guidelines

- Keep `tab-alert` zero-dependency at runtime.
- Preserve full SSR safety: never access `window` or `document` at module initialization time.
- Respect `prefers-reduced-motion` by default and never request `Notification` permission.
- Add or update Vitest tests under `tests/` for any behavior changes.
- Keep pull requests focused, small, and passing `typecheck`, `build`, and `test`.
- Please review [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) and [SECURITY.md](./SECURITY.md).

## Reporting Issues

Please open bugs and feature requests at <https://github.com/sumeethibare/tab-alert/issues> using the provided issue templates. Include your browser/Node.js version, reproduction steps, and expected vs. actual behavior.
