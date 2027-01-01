# Murshid · Conversation review

[Start with New chat](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=432811cc-49a5-4a6b-845d-81387ca2a063) · [Click through the Subframe prototype](https://app.subframe.com/c7f345a80763/design/432811cc-49a5-4a6b-845d-81387ca2a063/preview) · [Try the live model](https://murshid-judges-jkkmtdsj1-vardankapur72-5409s-projects.vercel.app/?theme=dark&headphones=lime)

## Six editable scenes

| Scene | What to review |
| --- | --- |
| [New chat](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=432811cc-49a5-4a6b-845d-81387ca2a063) | One question, the centered composer and three ways to get started. |
| [Checking the week](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=06a47a63-5cfa-4f2c-a79c-605c19f29541) | The mascot stays in the header while the checks update. Select the activity to advance. |
| [Review the plan](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=a432a296-cd3d-406a-8bc8-1511a5a7cf94) | One proposal shows the start time, work and breaks. Select the proposal to see the saved state. |
| [Saved and undo](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=37be633c-3679-423a-a83f-88d8e2ed6be6) | One approval changes the sample week. Select Undo to revisit the proposal. |
| [Free time in chat](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=dde4fa74-aa4e-4b0a-b488-67e461da74d4) | A short answer explains the chart’s value. Each day has three hours open before changes. |
| [Your week](https://app.subframe.com/c7f345a80763/canvas/2c46d1d6-1541-4347-b0cd-e92dbd98710c/edit?componentId=16e5fb2f-e53e-4cec-b28c-72a1b78cff70) | Compare the same week with the proposed lab report. The 25-hour overview includes the new focus blocks and breaks. |

The Subframe frames show example states. The browser app responds to new questions, checks the schedule and recalculates the charts. [The design brief](CLAY.md) explains the interaction rules.

## Implementation map

| Source | Responsibility |
| --- | --- |
| [App.tsx](src/App.tsx) and [plan.ts](src/plan.ts) | Conversation, approvals, current calendar and validation of proposed changes. |
| [Chat history](src/clay/history) and [navigation](src/clay/navigation) | A compact rail, a second shelf, tab-scoped history, mobile drawer and access to each school role. |
| [Mascot](src/clay/Mascot.tsx) and [rendering source](art/mascot) | The original two Blender rigs, eight expressions, still frames and motion at 24 fps. |
| [Miniatures](src/clay/icons), [glyphs](src/clay/glyphs) and [controls](src/clay/controls) | Original classroom models and small controls with their own material, focus and press states. |
| [Composer](src/clay/composer) and [activity](src/clay/activity) | Editable prompt, source notices, stop, elapsed time and expandable completed checks. |
| [Visual requests](src/clay/visual-request.ts), [insights](src/clay/insights) and [week overview](src/clay/overview) | Model view selection, saved and proposed totals, chart interaction and typed answers. |
| [Personal](src/clay/personal), [library](src/clay/library) and [staff](src/clay/staff) | Student tools, local documents, workload comparisons and school access. |
| [Studio](src/Studio.tsx) and [motion](src/Motion.tsx) | Seven component studies and three narrated-by-caption sample stories. |

## Review questions

1. Does selecting New chat leave the scheduled work intact? The report should remain unsaved until Sam approves it.
2. Can a student say only “Move that to Friday” and see the original activity revised? Confirm there is one change and one Undo.
3. Does the source line distinguish a model result from an offline answer? A disconnected browser must not claim to have called the model.
4. Can an old chart be reopened without changing the week? Refresh the chart and compare it with the restored schedule.
5. On a phone, can Sam reach history, stop, details and approval with the menu closed? Change language and check the time ranges.
6. Switch to the teacher and administrator. The teacher should see aggregate capacity. The administrator can manage fictional access. Neither should see the student’s private chats.

See the [research notes](study/RESEARCH.md), [component boundaries](src/clay/contract.md) and [run instructions](README.md).
