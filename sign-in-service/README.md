# Sign-in service of the CMS

This folder deploys [Sveltia CMS Additions](https://sveltiacms.app/docs/additions) to Cloudflare Workers. The editors of the CMS sign in to this service with a user name and a password.

The folder holds configuration only. The code comes from the npm package `@sveltia/cms-additions`, at a fixed version. The README of the repository says how the service is used (section "Sign-in service").

## Deploy

You need access to the Cloudflare account of the Worker `sveltia-cms-additions`.

1. Install the packages: `pnpm install`.
2. Sign in to Cloudflare one time: `pnpm exec wrangler login`.
3. Deploy: `pnpm run deploy`.

A deploy keeps the data of the service (the users, the settings, the key of the GitHub App).

## Update

The **Administration** page of the CMS shows a notice when a new version is out.

1. Read the release notes of the [service](https://github.com/sveltia/sveltia-cms-additions/releases).
2. Change the version of `@sveltia/cms-additions` in `package.json`.
3. Run `pnpm install`, then `pnpm run deploy`.
4. Sign in to the CMS and make one test save.
5. Commit `package.json` and `pnpm-lock.yaml`.

## Rules

- Do not write the admin secret into a file. It is a secret of the Worker (`ADMIN_SECRET`), and its only other copy is in the password manager of the site team.
- Do not change `wrangler.jsonc`, unless the release notes of a new version ask for it.
- `pnpm-workspace.yaml` keeps the install scripts of two packages off. The command line works without them.
