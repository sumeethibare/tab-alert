# Release Checklist — `tab-alert`

Maintained by **isuh & co** — *Small packages. Useful solutions.*
Repository: <https://github.com/sumeethibare/tab-alert>
Package: `tab-alert` (unscoped on npm)

> **Documentation only:** Do not run publish commands until the repository is pushed, CI is green, and the versioning decision below is confirmed.

---

## 1. Versioning Decision (Before First Publish)

Current `package.json` version: **`1.0.0`**

Before the very first publish to npm, decide whether to publish:

- **Option A — Beta prerelease first (recommended):**
  Publish `1.0.0-beta.0` under the `beta` dist-tag so early adopters can test real-world browser/framework behavior before promoting `1.0.0` to `latest`.
  ```bash
  # Example (do not run until ready to cut the beta):
  npm version 1.0.0-beta.0 --no-git-tag-version
  ```
- **Option B — Direct stable release:**
  Keep `1.0.0` as-is and publish directly to `latest`.

If you choose Option A, update `CHANGELOG.md` accordingly before tagging, and do **not** run `npm publish` without `--tag beta` for prerelease versions.

---

## 2. Pre-Release Validation

- [ ] Confirm you are on a clean `main` branch with the latest commits pulled.
- [ ] Verify `package.json` metadata:
  - `name`: `"tab-alert"`
  - `author`: `"isuh & co"`
  - `repository.url`: `"git+https://github.com/sumeethibare/tab-alert.git"`
  - `homepage`: `"https://github.com/sumeethibare/tab-alert#readme"`
  - `bugs.url`: `"https://github.com/sumeethibare/tab-alert/issues"`
  - `files`: `["dist", "README.md", "LICENSE"]`
  - `sideEffects`: `false`
  - Zero runtime `dependencies`
- [ ] Verify `LICENSE` copyright says `Copyright (c) 2026 isuh & co`.
- [ ] Confirm `CHANGELOG.md` reflects all changes for the target version.
- [ ] Run full local validation:
  ```bash
  npm run typecheck
  npm run build
  npm test
  ```
- [ ] Inspect the exact npm tarball contents with dry-run:
  ```bash
  npm pack --dry-run
  ```
  Confirm **only** `package.json`, `README.md`, `LICENSE`, and `dist/**` files are included. Confirm `RELEASE_CHECKLIST.md`, `.github/`, `src/`, and `tests/` are **excluded**.
- [ ] Confirm GitHub Actions CI (`CI` workflow) is green on Node.js **22**, **24**, and **26**.

---

## 3. Publish to npm (Docs Only — Do Not Auto-Run)

### Beta Release (`beta` dist-tag)

```bash
# Confirm npm authentication and active account
npm whoami

# Dry-run one final time
npm pack --dry-run

# Publish prerelease to the `beta` tag (does NOT overwrite `latest`)
npm publish --tag beta --access public
```

### Promoting / Stable Release (`latest` dist-tag)

After beta verification is complete (or when choosing Option B):

```bash
# If cutting stable 1.0.0 after beta:
npm version 1.0.0 --no-git-tag-version

# Publish to `latest`
npm publish --access public
```

> `prepublishOnly` automatically runs `npm run typecheck && npm run build && npm test` before publishing.

---

## 4. GitHub Release Procedure (`sumeethibare/tab-alert`)

1. Commit any version bump and changelog update on `main`:
   ```bash
   git add package.json package-lock.json CHANGELOG.md
   git commit -m "chore(release): vX.Y.Z"
   ```
2. Create an annotated git tag and push both commit and tag:
   ```bash
   git tag -a vX.Y.Z -m "tab-alert vX.Y.Z"
   git push origin main --follow-tags
   ```
3. Go to <https://github.com/sumeethibare/tab-alert/releases/new>.
4. Select tag `vX.Y.Z`.
5. Draft release notes using [`.github/RELEASE_NOTES_TEMPLATE.md`](./.github/RELEASE_NOTES_TEMPLATE.md).
6. For prereleases (`1.0.0-beta.0`, etc.), check **Set as a pre-release**.
7. For stable releases, check **Set as the latest release**.
8. Publish the GitHub release.

---

## 5. Post-Release Verification

- [ ] Check the package page on npm: <https://www.npmjs.com/package/tab-alert>
- [ ] Verify dist-tags:
  ```bash
  npm dist-tag ls tab-alert
  ```
- [ ] Smoke-test installation in a temporary empty directory:
  ```bash
  # Beta:
  npm install tab-alert@beta
  # Stable:
  npm install tab-alert@latest
  ```
- [ ] Confirm both ESM and CJS imports work for `tab-alert` and `tab-alert/react`, and verify TypeScript declaration resolution.
- [ ] Confirm README badges on GitHub and npm render properly (note: the npm version badge will show after the first publish).

---

## 6. Rollback & Deprecation

npm strongly restricts unpublishing published versions. Prefer deprecation + a patch release over unpublishing:

- **Deprecate a broken version (recommended):**
  ```bash
  npm deprecate tab-alert@X.Y.Z "Known issue with <brief reason>. Please upgrade to X.Y.Z+1."
  ```
- **Revert the `latest` dist-tag to a previous healthy version:**
  ```bash
  npm dist-tag add tab-alert@<previous-good-version> latest
  ```
- **Fix forward:** Cut and publish a patch release (`X.Y.Z+1`) and document the issue in `CHANGELOG.md` and the GitHub release notes.
- **Unpublish (emergency only, within npm's 72-hour policy window):** Only use `npm unpublish tab-alert@X.Y.Z` for accidental leaks or critical breakage immediately after publish, never if downstream users already depend on the version.
