# AI Office Studio

A design case study: a studio for designing a portable company of AI agents.

Prompts usually live in separate chats. There is no shared place to define a role, the tools it may use, the actions that wait for a person, and a package you can take somewhere else. AI Office Studio is that place. You design the company, see it as an office, and export it. The office is the presentation. The package is the product.

This repository is the hosted demo for that case study. It is a working design prototype, not a finished company.

## What a reviewer should look at

1. **Overview.** A startup team already exists: roles, departments, and whether the company is ready to export.
2. **One agent.** Open the CTO or the Product Designer. Read the role, the skill procedure, the tools, and the model.
3. **2D office.** The same company, on a floor. Drag a person between departments.
4. **Tools and permissions.** Which tools an agent may call, and which team actions wait for a person.
5. **Deployments.** What each destination keeps, changes, and drops, then an export.

Company data stays in the browser (IndexedDB). A refresh keeps the company on that machine. It does not sync to an account.

## Run a mission on the demo

The hosted path is one model call. The lead writes the deliverable and folds in up to four teammates. The local runner, below, is the multi-step path.

The default model is `gemini-3.5-flash`. If that model is missing for the key, the app asks the provider which models the key can call and tries the next ones. A rejected key or a quota error stops there.

Set one Gemini key on the host. Do not put it in the repository, in Settings as a committed value, or in an export.

```bash
GEMINI_API_KEY=your-key
```

`GOOGLE_API_KEY` is accepted as the same key. Visitors can also paste a Gemini, Anthropic, or OpenAI key in **Settings**. A key saved in the browser stays in that browser and is preferred over the host key. Exports never include it.

## Host it

The app is Next.js. Vercel is the straightforward host.

1. Create a repository from this folder. Do not upload `node_modules`, `.next`, or any `.env` file.
2. Import the repository in Vercel.
3. Add `GEMINI_API_KEY` under Project Settings → Environment Variables. Leave it off the client. There is no `NEXT_PUBLIC_` key.
4. Deploy. The build command is `npm run build`.

A mission can take most of a minute. The missions route asks for 60 seconds. On a plan that caps functions lower, a slow model call can time out; the page reports that failure instead of hanging.

## Run it locally

```bash
npm install
npm run dev
```

The web app opens at `http://localhost:3000`. The same command starts the local runner on port `4317`. The runner prints a six-digit code. Choose **Pair runner** in the top bar and enter it. Pairing is optional. Without it, **Start mission** uses the hosted one-call path.

```bash
GEMINI_API_KEY=your-key npm run runner
```

## What an export is

Deployments is the handoff, not a cloud host.

| Destination | What you get |
| --- | --- |
| AgentPack | The company file. Roles, teams, skills, tools, and approvals stay intact. |
| Codex | A project. Agents on other providers are marked as changed. |
| Claude Code | A plugin. Agents on other providers are marked as changed. |
| Your own runner | A container you host. The app does not run it for you. |

Each export says what carries over, what changes, and what is dropped. Tool access and evaluation cases can be left out of a destination. Credentials are declarations only.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Web app and local runner |
| `npm run dev:web` | Web app only |
| `npm run runner` | Local runner only |
| `npm run validate` | TypeScript check |
| `npm test` | Studio logic tests |
| `npm run lint` | ESLint |
| `npm run build` | Typecheck, tests, then a production build |

## Project layout

- `src/app/`: Next.js app, including the demo mission and model routes
- `src/components/`: studio screens, the agent editor, and the office view
- `src/components/office/`: PixiJS office
- `src/lib/`: company model, seed company, skills, export, and model calls
- `runner/`: local multi-step runner
- `tests/`: studio logic tests
- `catalog/`, `schemas/`, `scripts/`, `generated/`: an earlier static marketplace of role packages. The studio does not depend on them.
