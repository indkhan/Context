# Repository Guidelines

## Project Structure & Module Organization
This repository is a Next.js 15 + TypeScript app using the App Router.

- `app/`: routes, layout, global styles, and API endpoints (for example `app/api/chat/route.ts`).
- `components/`: UI and feature components; shared primitives live in `components/ui/`.
- `ai/`: model/provider wiring and tool logic for chat behavior.
- `lib/`: reusable utilities and hooks.
- `public/`: static assets (SVGs, icons).
- Root config: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`.

## Build, Test, and Development Commands
Use `pnpm` (lockfile is `pnpm-lock.yaml`).

- `pnpm dev`: start local dev server with Turbopack.
- `pnpm build`: create a production build.
- `pnpm start`: run the production server after build.
- `pnpm lint`: run Next.js + TypeScript ESLint checks.

Example workflow:
```bash
pnpm install
pnpm lint
pnpm dev
```

## Coding Style & Naming Conventions
- Language: TypeScript (`.ts`/`.tsx`) with `strict` mode enabled.
- Indentation: 2 spaces; keep imports grouped and remove unused symbols.
- Components: use `PascalCase` for exported React components and filenames that match existing style (mostly kebab-case, e.g. `model-picker.tsx`).
- Utilities/hooks: `camelCase` exports; hooks prefixed with `use` (example: `use-scroll-to-bottom.tsx`).
- Path alias: use `@/*` from `tsconfig.json` for internal imports where appropriate.
- Linting baseline: `next/core-web-vitals` + `next/typescript`.

## Testing Guidelines
There is currently no dedicated test runner configured. Minimum quality gate is:

- `pnpm lint`
- `pnpm build`

When adding tests, colocate them near source as `*.test.ts` / `*.test.tsx` or in a `__tests__/` folder, and document the command in `package.json`.

## Commit & Pull Request Guidelines
Recent history includes mixed styles (`feat: ...` and informal messages). For new work, use Conventional Commit style:

- `feat: add model fallback for chat route`
- `fix: handle empty tool response`
- `docs: update contributor commands`

PRs should include:
- Clear summary of behavior changes.
- Linked issue/ticket (if available).
- Validation notes (`pnpm lint`, `pnpm build` results).
- Screenshots/GIFs for UI changes in `app/` or `components/`.

## Security & Configuration Tips
- Keep secrets in `.env.local`; never commit credentials.
- Use `.env.example` for non-sensitive variable names only.
- Review `middleware.ts` and auth/provider changes carefully since they affect request flow and access control.
