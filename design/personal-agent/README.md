# Murshid after school

A design preview on the local branch `codex/murshid-personal-agent`. The deployed judges build and the championship entry are separate. This branch adds a standalone React entry and reuses the existing Murshid planner, role projections, student safety checks and judges chat client.

## Try it

Use Node 22 or later and the workspace's installed dependencies. Run these commands from the repository root.

```sh
node design/personal-agent/build.mjs
node design/personal-agent/preview.mjs
```

- [Try the prototype](http://127.0.0.1:4380/). Open the source row, try tomorrow or type a free-form request. The profile button switches roles, language and appearance. The plus button opens planning tools. Use the menu to start over.
- [Watch both stories](http://127.0.0.1:4380/motion). This scripted motion study renders the actual components and planner locally. No model calls are made. Space pauses or resumes, and the arrow keys step through scenes.
- [Try Arabic](http://127.0.0.1:4380/?lang=ar), [dark mode](http://127.0.0.1:4380/?theme=dark), [teacher](http://127.0.0.1:4380/?role=teacher) or [admin](http://127.0.0.1:4380/?role=admin).
- [View the reference study](http://127.0.0.1:4380/references). The 22 images are linked to their publishers and require internet access.
- [Edit the Subframe design](https://app.subframe.com/c7f345a80763/canvas/1f3e06e9-e187-4e1a-a75e-6ca2ea9888d3/edit?componentId=f0350332-ad21-4993-aa03-6028285c2add) or [click through its scripted prototype](https://app.subframe.com/c7f345a80763/design/f0350332-ad21-4993-aa03-6028285c2add/preview).

The server binds to 127.0.0.1 only. To use a different port, set `PORT` before starting it. The offline HTML files in `dist/personal-agent` work directly from disk. Keep the motion and offline pages together so the link between them works.

## What is live

Only a person sending a message in the online prototype can initiate a model call. Navigation, approvals, Undo, the opening assignment, the school invite and exact edits run locally. Chat passes the current message, an optional previous request or the fictional report context, and limited schedule facts to the existing judges API. That endpoint can call OpenAI. Use fictional details only. If the service is unavailable, a visible notice identifies the more limited local planner.

Schedules use the fictional week beginning Monday, 28 December 2026 in Dubai. No school account, email or external calendar is connected. An accepted change lives in memory until the tab is reloaded. Switching roles starts a separate conversation with the same sample week. Teacher messages use aggregate workload information. The teacher can prepare a brief and the student decides whether a sample assignment belongs in their week.

## Verification

```sh
node design/personal-agent/build.mjs
node design/personal-agent/verify.mjs
apps/web/node_modules/.bin/tsc --project design/personal-agent/tsconfig.json --noUnusedLocals --noUnusedParameters
```

The checks cover scheduling, unsaved state, undo, role access, context boundaries, split sessions, sample invitation conflicts, real deadlines, new activities without a deadline, existing model contracts, RTL labels and offline file restrictions. They use the planner without calling a model.
