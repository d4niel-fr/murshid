# Delivery Gate: new teacher and student features, anti-slop pass (14 Dec 2026)

Scope: class tools (name picker, group maker, timer), parent contact log, read receipts on class announcements,
"What do I need?" on student marks, and an anti-slop pass across both apps. Direction: `DESIGN.md` section 0
(Paper). Rules: antislop (miqdadbadjuber/anti-slop), read only. Report format: full, because two screens are new.

Evidence scripts were run against production builds of all three apps (`next build`, `tsx src/node.ts`):
`new.cjs` (17 checks), `keys.cjs` (4), `teacher.cjs` (18), `flows.cjs` (20), `audit.cjs` (138 page loads, desktop
1440px and iPhone 13), plus the unit and API suites (997 tests).

## Block 1: Hard Gate (every answer must be no)

| Rule | Result | Evidence |
|---|---|---|
| R-02 em dash | PASS | No em dash in any UI string added or changed. The only ones left are in code comments and the retired Clay sections of DESIGN.md (documentation, not UI). |
| R-03 mobile | PASS | `audit.cjs` on iPhone 13: no horizontal overflow on any of 69 pages, including `/admin/teacher/tools` and the student page with the contact log. Every button answers a tap within 44px (checked with `elementFromPoint` 21px above and below centre). |
| R-17 numbers | PASS | Every number shown is computed from data: read counts, marks needed, groups, timer. No sample or invented figures. |
| R-18 testimonials | PASS | None added. |
| R-23 assets | PASS | No logos, photos or illustrations created. |
| R-24 navigation | PASS | One new nav item, Class tools, goes to a real page. The Notices page and nav item were removed with the feature. |
| R-25 contrast | PASS | Muted text #67645c: 5.1:1 on the new panels (#f1eee6), 5.78:1 on cards, 5.37:1 on paper. Hover fills (#e3dfd4) only hold ink text (14.2:1). |
| R-26 dead controls | PASS | `new.cjs` clicked every new control and checked its result: pick, new round, presets, custom time, start, pause, reset, time's up, mute, group size, random, mixed, make groups, log a contact, mark done, delete, post, read receipt, target picker. |
| R-27 states | PASS | Empty: contact log ("Nothing logged for … yet. After you call, email or meet a parent, log it here …"), picker ("A name shows here …"), group maker (says when marks are missing). Loading: skeleton rows sized like the content. Errors: `role="alert"` sentences. |
| R-28 FAQ | PASS | Not touched. |
| R-32 keyboard | PASS | `keys.cjs`: a visible focus ring on all 22 tab stops of class tools and all 30 on the student page (the chart bars had none before this pass; fixed). Enter picks a name; the log dialog takes focus and closes on Escape. |
| R-33 no patch scripts | PASS | Every source change was made in the editor (Edit/Write), not with replace scripts. |
| R-34 theme toggle | PASS | Only tokens were used (`--surface-2`, `--border`, `--text`), and they have dark values in `tokens.css`. |
| R-35 run before delivery | PASS | Production builds were run and clicked through. See the scripts above, all PASS. |
| R-36 claims | PASS | None added. |
| R-37 direction | PASS | DESIGN.md section 0 records the owner's Paper direction, the Design Read and the dials. |
| R-38 fabricated content | PASS | Demo school data is labelled synthetic in the portal ("All students are synthetic demo data"). New features start empty; nothing is seeded. |
| R-39 controls | PASS | Native buttons, select, inputs and checkboxes with visible labels or `aria-label`. `cursor: pointer` on every enabled button (base layer). Hover, pressed and disabled states. Name roll and card cascade respect reduced motion. |
| R-40 reserved space | PASS | Skeletons hold space while data loads. Page layout shift: 0 on phones; 0.048 on desktop teacher pages, from the sidebar that was already accepted. |

## Block 2: Purpose-Gate (reason written)

| Rule | Result | Evidence |
|---|---|---|
| R-01 gradients | PASS | None. |
| R-04 icons | PASS | Removed every sparkle, wand and wand-sparkles icon (22 uses across both apps and the nav package); each now has an icon that names the feature, or none. Lucide choice is explained in DESIGN.md. |
| R-06 uppercase labels | PASS | Eyebrow and capital serif reasons are in DESIGN.md. The eyebrow dot is kept because the owner asked for it (open question below). Data labels use `.eyebrow-plain`. |
| R-09 badges | PASS | Every badge marks a state: New (unread), Pinned, Follow up by / overdue, Followed up, Call first. |
| R-12 shadows | PASS | No new shadows. |
| R-19 motion | PASS | Each animation's purpose is in the DESIGN.md motion table. The student card cascade was cut from 1.2s to under 1s (`audit.cjs`: no long animations left). |

## Block 3: Liveliness

| Check | Result | Evidence |
|---|---|---|
| Dials declared | PASS | DESIGN.md: marketing 2/2/2, student app 1/2/2, teacher portal 1/1/2. |
| Output matches dials | PASS | The motion dial was corrected from 1 to 2 after measuring: both apps have short enter transitions, which is MOTION 2. |
| Focal point | PASS | Class tools: the picked name and the timer digits in the display serif. Student marks: the result, then the target sentence. |
| One accent | PASS | Lime stays on ink; new screens use ink for the active choice. |
| Identity motif | PASS | Capital serif display for the one thing to read from across the room (picked name, timer). |
| Design Read | PASS | DESIGN.md section 0. |

## Block 4: Craft and consistency

| Check | Result | Evidence |
|---|---|---|
| One job, one feature (R-05/R-31) | PASS | Class notices were removed: the class stream already does announcements. Read receipts were added there instead. |
| Tokens used as documented (R-29) | PASS | Fixed hovers across the teacher portal: 29 hover styles in 14 files went to `--surface` on `--surface` cards, which showed nothing. They now use `--surface-2`, the token documented for hovers inside a card. |
| Written reasons (R-31) | PASS | DESIGN.md decision log; code comments on the read-receipt rule, rounding, fairness and touch targets. |

## Open question for the owner

The dot before section eyebrows (for example "● HANDED IN" on stat cards) is part of the direction you gave.
Antislop counts a dot that marks no state as decoration. It is kept as you asked; say the word and it goes.
