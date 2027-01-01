# Murshid · Clay studio

This directory builds the [judges’ landing page](https://murshid-judges.vercel.app/), [class introduction and tour](https://murshid-judges.vercel.app/demo), [sample chat](https://murshid-judges.vercel.app/judges) and [personal planner](https://murshid-judges.vercel.app/app). The [repository release command](../../scripts/build-judges.mjs) and the independent staging command use the same source and publish list.

[Dark theme with lime headphones](https://murshid-judges.vercel.app/judges?theme=dark&headphones=lime) · [Review the layout and behavior](DESIGN.md) · [See the design brief](CLAY.md)

## Run the conversation

Use the repository’s installed dependencies with Node.js 22 or later. From the repository root, run

```sh
node design/personal-agent/build.mjs
node design/personal-agent/preview.mjs
```

- [Open the dark chat with lime headphones](http://127.0.0.1:4388/?theme=dark&headphones=lime) or [start in daylight](http://127.0.0.1:4388/). Choose the role in the header. Use the clock on compact screens to browse previous chats and charts.
- [Try Arabic](http://127.0.0.1:4388/?lang=ar), [the teacher](http://127.0.0.1:4388/?role=teacher), [the administrator](http://127.0.0.1:4388/?role=admin) or [weekly analytics](http://127.0.0.1:4388/#insights).
- [Inspect the seven sets of components](http://127.0.0.1:4388/studio) and [play the three offline stories](http://127.0.0.1:4388/motion?theme=dark&headphones=lime). Space pauses playback. Left and right move by scene.
- [Run without the model](http://127.0.0.1:4388/offline). The offline, motion and studio HTML files in `dist/personal-agent` also work directly from disk. Keep those files together.
- [Review the product images](http://127.0.0.1:4388/references), [component references](http://127.0.0.1:4388/study) and [layout comparisons](http://127.0.0.1:4388/layout). These separate research boards load images from their publishers.

The preview listens only on 127.0.0.1. Set `PORT` to choose another port. The local preview can use installed KMR Melange Grotesk and Quadrant Notepad faces. The hosted and standalone documents use DM Sans, Newsreader and IBM Plex Sans Arabic. They include their license notices.

## Test with your own words

Use only fictional examples. Ask “I have a robotics pitch. Can you give me 45 minutes to rehearse on Thursday at 6:15 pm?” Follow with “Actually, could we move that to Friday at 7:10 pm instead?” Review both blocks before applying the plan. Ask which evenings are free, undo the change, and reopen the earlier chart. **Use latest week** should update it to the restored week.

The online entry can call OpenAI through the existing judges API. It sends the message, optional prior context, role and limited counts and times. A small set of navigation, confirmation, safety and Undo commands stays local. Charts use bounded view choices and get all their values from the planner. Unavailable services and local answers are labeled. Click the source line and the activity disclosure to check a response.

The school week begins Monday, 28 December 2026 in Dubai. All people, assignments and events in this preview are sample data. A calendar edit needs an explicit approval and stays in this tab. Every direct demo link first shows the roster. Reloading, leaving the demo or choosing **Start over** discards sample changes, conversations and history. The app never reads old chats from session storage. This preview does not connect to a real calendar, send mail or publish to Teams.

The guided tour runs with its own copy of the fictional week. It uses the scheduler, class totals and admin controls without making model calls. The optional voice guide uses a local English or Arabic voice when available. Dictation in hosted chat is a separate feature. It sends up to 20 seconds of audio for transcription only after confirmation. Cancel, leaving the page and automatic time limits do not submit a recording. A transcript remains an editable draft.

For signed-in use, build with `node scripts/build-judges.mjs` and run `node scripts/preview-judges.mjs` with the separate planner service token in the process environment. See [account setup](../../supabase/functions/personal-planner/README.md). The design-only preview and offline file do not provide authentication.

## Verify

```sh
node design/personal-agent/build.mjs
node design/personal-agent/verify.mjs
apps/web/node_modules/.bin/tsc --project design/personal-agent/tsconfig.json --noUnusedLocals --noUnusedParameters
```

The checks use the actual scheduling engine and test doubles for the network. They cover role isolation, unsaved changes, repeated questions, stale charts, undo, split sessions, school invitations, time windows, safety, Arabic and offline network restrictions. A browser test against a real deployment is needed to check live AI access.

`stage.mjs` prepares an allowlisted Vercel directory in the OS temporary folder. It contains the web previews, the judge and personal account handlers and a route configuration. The script does not publish, change a domain or copy any credentials. The judges’ chat requests same-origin credentials so the protected staging site works with Vercel sign-in. The simulation and sample chat need no account. The server forwards no browser credentials to the AI service.
