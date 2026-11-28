# Student workspace

Where a task is actually done: `/student/assignments/[id]`
([`Workspace.tsx`](../src/app/student/%28focus%29/assignments/%5Bid%5D/Workspace.tsx)). Three files —
`index.html`, `style.css`, `script.js` — a live preview, the task's autotests, and a recording of how
the code was written.

## Editor

[`CodeTabsEditor`](../src/components/code/CodeTabsEditor.tsx) picks the editor by pointer type:
Monaco on desktop, CodeMirror 6 on touch devices. Monaco is self-hosted from `public/monaco`
(`scripts/copy-monaco.mjs` runs on `postinstall`) — no CDN. Emmet expansion is wired for both.

## Preview

`buildPreviewDocument` ([`src/lib/preview.ts`](../src/lib/preview.ts)) assembles one HTML document
from the three files and adds:

- `<base href="/media/">` so relative image paths resolve to `public/media`;
- a one-line console/error bridge that `postMessage`s logs and errors to the parent (kept on one line
  so the student's script keeps its own line numbers);
- `storageShim`: an in-memory `localStorage`/`sessionStorage` (the real one throws in a frame without
  `allow-same-origin`). The preview posts every change to `PreviewPane`, which passes the items into
  the next run, so saved data survives re-runs like a page reload. Lesson examples and result pages
  get the same stand-in without persistence (`FRAME_HEAD`).

The frame is sandboxed **without** `allow-same-origin`, so the page cannot reach the platform's
cookies or DOM. `PreviewPane` only accepts messages coming from its own frame, keeps the last 200 log
lines and debounces auto-run by 700 ms.

## Autotests

Rules come from the assignment; browser rules run in a hidden sandboxed frame built by
`buildTestDocument`, `code` rules are evaluated on the source. The rule list, the gotchas and how to
author tests are in [autotests.md](autotests.md).

The student can run the tests before submitting. The score that counts is the one produced when the
teacher opens the submission: the review page re-runs the tests in the teacher's browser and saves
the result (`saveAutotestResults`) — the student's own run is not trusted.

## Integrity recording

[`src/lib/integrity.ts`](../src/lib/integrity.ts) plus
[`useIntegrityRecorder`](../src/app/student/%28focus%29/assignments/%5Bid%5D/useIntegrityRecorder.ts).

Every document change is stored as `[time, fileIndex, from, to, text, kind]` where kind is typed,
pasted, Emmet, delete, undo/redo or other. Active time ticks every 5 s while the tab is visible and
the student is not idle; leaving the page is counted (clicking into the preview iframe is not).

The summary and the recording travel with the draft and end up on the submission, where the teacher
sees them as a card plus a replay player. Classification is corrected server-side: a "typed" insert
longer than 30 non-whitespace characters counts as a paste, a huge Emmet expansion counts as a paste,
and re-inserting the starter code does not. Flags include `mostlyPasted`, `largePaste`, `tooFast`,
`manyTabSwitches` and `replayMismatch` (replaying the events does not reproduce the submitted files).

Everything here arrives from the student's browser, so it is validated: ≤ 100 000 characters per
file, ≤ 20 000 events per segment, ≤ 1 000 000 characters of recording (oldest segments are trimmed
first). Treat the flags as a reason to look, not as proof.

## From draft to grade

1. The workspace loads the starter code or the saved `CodeDraft` and starts a recording segment.
2. Typing autosaves 1.5 s after it stops (`saveDraft`), merging the segment into the draft.
3. **Submit** (`submitWork`): autotests run, then a `Submission` is created with the next `attempt`,
   `status: NEEDS_REVIEW`, the autotest results and score, the integrity summary and the recording.
   The draft is reset to the submitted code so the next attempt records from scratch. The teacher gets
   a `submission.new` notification, and the AI queue is kicked when AI review is enabled.
   The student sees an "AI fikri" card while waiting: a spinner while the review is `QUEUED`/`RUNNING`
   (the page refreshes every 6 s for about 3 minutes, and each load kicks the queue), then only the
   positives and tips in their language. Scores, the verdict and the hand-written-code estimate stay
   with the teacher. The card is hidden once the work is `ACCEPTED`.
4. The editor stays locked while the status is `SUBMITTED`, `NEEDS_REVIEW` or `ACCEPTED`. Only
   `RETURNED` reopens it.
5. The teacher reviews: score (required when accepting) and comment; `ACCEPTED` or `RETURNED`.
   The student and their parents are notified, and the page jumps to the oldest work still waiting.

`autotestScore` is a percentage of the rule points, independent of `Assignment.maxScore`. The AI's
own score is advisory and never becomes `Submission.score`.

## Access

A task page, a draft save, a submit, the task list, the reports and the `/results` blocks all go
through `studentOpenAssignmentWhere` — see [access control](access-control.md). A locked task cannot
be reached by guessing its URL.

## Written answers (TEXT tasks)

`Assignment.kind` is `CODE` (everything above) or `TEXT` — the AI Foundation course, where the student works with
an AI chat and hands in a written answer: their prompts, the AI's replies and their own conclusions.

- The student page renders `TextWorkspace` instead of the editor: the task, then one text field that starts from
  the task's answer outline (`templateUz` / `templateRu`) and autosaves into `CodeDraft.answer`.
- `submitAnswer` stores the text in `Submission.answer` (the code fields stay empty) and queues the AI review.
- The queue calls `reviewAnswer` for TEXT tasks: same report shape as for code, judged against `Assignment.criteria`
  (Russian, written for the reviewer and the teacher). Pasted AI replies are expected; "Самостоятельность" there means
  the student's own conclusions.
- The teacher's review page shows the answer, the task and the criteria; there is no integrity recording.
- The content importer reads `kind: "text"` and `criteria` from `tasks.mjs` and the outlines from
  `<key>.template.uz.md` / `<key>.template.ru.md`.
- `/admin/stats` lists, per group, every task someone has sent: how many sent it, how many were accepted, the average
  teacher score and the average AI "task done" score.

## Course certificates

A student gets a certificate automatically once the teacher has accepted their latest attempt of every published
task of a course (`src/lib/certificates.ts`).

- Accepting a work on the review page calls `issueAndNotify`: new certificates are created and the student and their
  parents get a `certificate.issued` notification. The student's progress page also catches up on courses finished
  before certificates existed.
- `Certificate` keeps a snapshot (name, course titles, lesson count, date) and a short public `code`. Codes use an
  alphabet without 0/O/1/I.
- The student sees their certificates on `/student/progress` and opens each at `/student/certificates/<id>`
  (prints or saves as PDF on one A4 landscape page). Parents and the teacher see the list on the child's / student's page.
- `/c/<code>` is the public check page: anyone with the link sees that the certificate is real. It is `noindex` and
  disallowed in robots.txt; the privacy policy mentions it.
- A course's later tasks don't affect an issued certificate.

## Student helper (codov yordamchi)

A round button in the bottom-left corner of every student page opens a chat with the AI helper (Gemini).

- **Chat.** It answers questions about the course material only and declines anything else. It gives hints, not ready solutions. It can link up to two of the student's open lessons under an answer. On a task page the question goes along with the current code (or written answer), the failing autotests and the console errors. Each student can ask 40 questions a day. Questions and answers are stored in `AssistantMessage`, which drives the history and the limit.
- **Unasked tips.** While a student works on a code task, `useCoach` (in `src/components/assistant`) watches the work through `live-task.ts`. The workspace re-runs the autotests on its own 10 s after the student stops typing. The helper sends a tip when:
  - an error stays in the console for more than a minute while the student pauses;
  - the same autotests keep failing for 4 minutes while the student keeps editing;
  - the task takes over 12 minutes (once per task).

  It praises the student once, when every autotest passes after some had failed. Limits: at most 4 tips per task, 4 minutes apart on one task and 2 minutes apart overall (praise skips the gap), and 15 tips a day. Students can turn tips off in the helper window; the choice is kept in localStorage. A tip is dropped when the model writes it in a language other than the interface's.
- **Code:** `src/lib/ai/assistant.ts` (context, prompts, limits), `src/app/api/assistant` (`GET` history, `POST` question, `POST nudge`). The helper is hidden when `GEMINI_API_KEY` is not set.
