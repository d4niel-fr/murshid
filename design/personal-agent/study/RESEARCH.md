# Murshid after school · design study

**Start with the student’s question.** The first screen invites Sam to type in his own words. Keep the report in the side panel and offer it as one of three suggestions. Once Sam asks, show the finish time in the proposal and let him change it before committing.

[Compare two versions of Monday and eight component previews](COMPONENTS.html) · [See the original product gallery](../References.html) · [Check the sample planner cases](../src/plan.test.ts)

## What the product images show

- [Claude Duet’s phone brief](https://claude.com/static/duet/phone-0.png) puts a recognizable mark between two small controls. In a single message, the task names open the work. [Anthropic’s mobile frames 3 and 4](https://play.google.com/store/apps/details?id=com.anthropic.aibo) separate editing a draft from browsing work by status. Use the assignment title as a link to its source and put one decision under the preview. [Duet’s ongoing work](https://claude.com/product/claude-duet) depends on services the sample week does not have. Identify the sample next to its source.
- [Meta’s Muse frames 1–3](https://play.google.com/store/apps/details?id=com.facebook.aura) show a form inside the thread, an approval scoped to one transaction and a seat map during selection. The small object makes the work verifiable. Adapt [Muse’s calendar use case](https://ai.meta.com/muse/productivity/) with the actual intervals that move. Keep the composer available for “I have pottery until 7.”

## Component decisions

| Surface | Direction for Murshid |
| --- | --- |
| Presence | Keep the [original black head](../../../apps/web/public/classroom/bot.webp), slight tilt, two light bars, dark pads and narrow arch. Change lime to peach. A broad [area light](https://docs.blender.org/manual/en/4.4/render/lights/light_object.html) and fine, low-strength [bump](https://docs.blender.org/manual/en/4.4/render/shader_nodes/vector/bump.html) give the clay a soft edge. Test the silhouette at 56 px on both themes. A short eye movement can acknowledge approval. |
| Buttons and icons | Borrow the compressed edge of [Tactile 3D Button](https://21st.dev/@bidyut10/components/three-d-button). Start with 1 px of travel and a static 2–3% [grain tile](../../../apps/web/public/classroom/grain.png) behind the label. Use [Grain Gradient](https://21st.dev/@paper-design/components/grain-gradient) to compare texture size. Keep the app’s surface still and the text clean. Keep navigation at one [Lucide stroke weight](https://lucide.dev/guide/react/basics/stroke-width). Use the [notebook](../../../apps/web/public/classroom/notes.webp) or [calendar](../../../apps/web/public/classroom/dates.webp) at a larger scale where its silhouette identifies the content. |
| Side menu | [Wensity’s sidebar](https://21st.dev/@wensity/components/sidebar) separates destinations from the account. Use a leading drawer with After school, My week, Schoolwork and Sharing. Mark the current destination. Keep role, language and appearance together. Return to the same draft and scroll position. |
| Activity | [Thinking](https://21st.dev/@victor-teles/components/thinking) distinguishes progress, completion and errors. [Agent Activity](https://21st.dev/@starc007/components/agent-activity) uses small marks to distinguish the current step from finished ones. Show the one operation actually pending. On completion, “What I checked” can show the deadline, study window, conflicts and breaks. Skip timed fake stages, private reasoning and invented tool calls. Announce meaningful changes through a [status region](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). |
| Composer | [21st’s Input Bar](https://21st.dev/@21st/components/input-bar/with-attachments) keeps the input and action together as content grows. Keep the composer above the keyboard as in [Composer Mobile](https://21st.dev/@aadixc0de/components/composer-mobile). Use plus for available planning tools. Swap Send for Stop in place. On cancellation, restore the text and keep the accepted week. Explain when only the local planner is available. |
| Invitation | In [Invitation.tsx](../src/Invitation.tsx), keep exact times and breaks legible. Offer Add to my week and Change time. A conflict preview names every affected item. Apply the changes together and keep Undo with the result. If the work cannot fit, explain the shortfall and offer a real alternative. |

## Answer a question with the right chart

**“Can I still go to robotics?”** Align the saved and proposed evenings to one clock. The [sample week](../../../apps/web/src/components/judges/week.ts) gives Sam a 6–9 pm study window. A 5:30–7 pm club occupies 60 minutes of that window. Physics shifts from 6–7:40 to 7–8:40. Both estimates include 90 focus minutes and two five-minute breaks. A finish time describes the last work block. Use the [scheduler’s remaining windows](../../../packages/core/src/compass.ts) for availability because it reserves another five minutes before the next task.

**“Which day is busiest?”** Use the whole calendar when comparing busy days. For a question about study hours, sum the focus blocks from [the planner](../src/plan.ts) and leave out breaks and other commitments. Use seven bars with [keyboard access](https://21st.dev/@kevingirelli/components/bar-chart) with a [zero baseline](https://www.datawrapper.de/docs/why-our-column-and-bar-charts-start-at-zero). Selecting a day reveals the exact sessions. Show the same numbers in [readable text](https://www.w3.org/WAI/tutorials/images/complex/). Keep drafts separate from saved totals. An empty week needs a plain answer. Scheduled minutes alone cannot establish completion, grades or motivation.

**“Who can see this?”** Follow the [role boundaries](../../../docs/MURSHID.md). Teachers can compare shared capacity against deadlines. Preserve unknown estimates. Keep personal reasons and titles private. A Teams brief stays a draft until the teacher publishes in Teams.

## Review at actual size

Apply [Anti AI Slop](https://github.com/muris11/anti-ai-slop/blob/main/skills/antislop-ui/SKILL.md) by removing redundant containers. Follow [Impeccable](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/SKILL.md) by checking the most common task first. Use [Taste Skill](https://github.com/Leonxlnx/taste-skill/blob/main/skills/taste-skill/SKILL.md) to check focus restoration and [Anthropic’s design guidance](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) to concentrate motion on the changed interval.

- At 320 px and desktop width, try a long title, an open keyboard and a stopped reply. Aim for [44 px targets](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) and [4.5:1 ordinary text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
- In [Arabic](https://www.w3.org/International/questions/qa-html-dir), mirror navigation and isolate time ranges. Use the installed Granola faces in the local review and IBM Plex Sans Arabic for Arabic text. Check Escape and [focus return](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). Reduced motion should show the finished comparison immediately.

These are design recommendations based on published images, public component previews and local source. The linked studies contain no student data or connected accounts.
