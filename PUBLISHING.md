# Publishing n8n-nodes-fanoutrelay

This repository is the public source for the npm package `n8n-nodes-fanoutrelay`.

Do not publish the verified n8n node from a laptop after the first release. After the first npm publish, use GitHub Actions with Trusted Publishing (OIDC) and provenance. Do not store an `NPM_TOKEN` for later releases.

Nothing in this document publishes a package by itself. The account owner must complete the first npm publish with a passkey.

## First npm publish (passkey)

The first publish of a new npm package cannot use Trusted Publishing. The npm account that owns the package must publish once from a trusted machine and confirm with a passkey.

1. Sign in to npm as the owner of the package.
2. From the repository root, after tests pass:

```bash
npm ci --ignore-scripts
npm test
npm publish --access public
```

3. Confirm the package exists at https://www.npmjs.com/package/n8n-nodes-fanoutrelay

Publishing automatically runs the build, lint and tests through `prepublishOnly`. A plain `npm publish` works without setting additional environment variables.

The first local publish does not generate provenance. Later releases from GitHub Actions generate provenance because the workflow passes `--provenance`.

## Configure npm Trusted Publishing

After the first publish, open the package on npmjs.com:

1. Open **Settings → Trusted publishing**.
2. Add a GitHub Actions publisher:
   - Organization or user: `fanoutrelay`
   - Repository: `n8n-nodes-fanoutrelay`
   - Workflow filename: `publish.yml`
   - Environment: leave empty
3. Do not add an `NPM_TOKEN` secret to the GitHub repository.

Later releases:

```bash
git tag v0.1.1
git push origin v0.1.1
```

The `.github/workflows/publish.yml` workflow requests an OIDC token (`id-token: write`) and runs `npm publish --provenance --access public`. The workflow uses Node 24, which includes npm 11.5.1 or later as required for Trusted Publishing (OIDC).

## n8n verification

After `n8n-nodes-fanoutrelay` is on npm:

1. Confirm the package keyword `n8n-community-node-package`.
2. Confirm the GitHub repository URL in `package.json` matches the public repository.
3. Confirm the publish used GitHub Actions and provenance.
4. Run `npx @n8n/scan-community-package n8n-nodes-fanoutrelay`.
5. Submit the package in the n8n Creator Portal.

The n8n linter currently requires `author.email` in `package.json`. This repository leaves that field empty because public package metadata must not contain email addresses. Add a reachable author email only if you decide that n8n verification needs it.

The lint script runs the default n8n ESLint checks and disables only the requirement for an author email. The default ESLint configuration and n8n strict mode remain unchanged.

Install with npm ci --ignore-scripts to skip compiling native dependencies, such as isolated-vm, that are not needed to build, lint, or test this node.

## Checklist

- [ ] Push this repository to `fanoutrelay/n8n-nodes-fanoutrelay`
- [ ] First npm publish of `n8n-nodes-fanoutrelay` with the owner passkey
- [ ] Add the npm Trusted Publisher for `publish.yml`
- [ ] Tag later versions only after Trusted Publishing is configured
- [ ] Submit the n8n node for verification
