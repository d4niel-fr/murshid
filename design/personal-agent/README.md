# Murshid · Clay studio

This is the standalone chat preview on `codex/murshid-clay-studio`. The [submitted app](https://murshid-judges.vercel.app/) remains separate.

[Open the protected test deployment](https://murshid-judges-jkkmtdsj1-vardankapur72-5409s-projects.vercel.app/?theme=dark&headphones=lime) · [Edit the Subframe canvas](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=432811cc-49a5-4a6b-845d-81387ca2a063) · [Review the layout and behavior](DESIGN.md) · [See the design brief](CLAY.md)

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

The school week begins Monday, 28 December 2026 in Dubai. All people, assignments and events in this preview are sample data. A calendar edit needs an explicit approval and stays in this tab. Reload restores the week and the role’s own conversations when session storage is available. **Start over** clears the tab’s sample state. This preview does not connect to a real calendar, send mail or publish to Teams.

## Verify

```sh
node design/personal-agent/build.mjs
node design/personal-agent/verify.mjs
apps/web/node_modules/.bin/tsc --project design/personal-agent/tsconfig.json --noUnusedLocals --noUnusedParameters
```

The checks use the actual scheduling engine and test doubles for the network. They cover role isolation, unsaved changes, repeated questions, stale charts, undo, split sessions, school invitations, time windows, safety, Arabic and offline network restrictions. A browser test against a real deployment is needed to check live AI access.

`stage.mjs` prepares an allowlisted Vercel directory in the OS temporary folder. It contains the web previews, the existing judge handler and a route configuration. The script does not publish, change a domain or copy any credentials. The shared client keeps omitted credentials by default. Only this preview requests same-origin credentials to satisfy Vercel’s deployment protection.
