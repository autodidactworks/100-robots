# What should you tell an AI when its robot code fails?
Written before the runs, 29 December 2026.

- Models: gemini-3.1-flash-lite and gemini-3.5-flash-lite (free quota), API defaults, no system prompt.
- 12 separate chats per model. Each starts with the page's prompt; the first answer is shared by all four branches, so branches are compared on equal starts.
- After each answer the program runs in the same standard 100 rooms. Two rewrites per branch. The branches differ only in the note:
  1. score: how many passed, how many falsely claimed done
  2. positions: that, plus start and end positions of up to four failed rooms
  3. steps: that, plus every command with what it touched and moved, and what happened to the robot
  4. causes: that, plus a measured cause for each failure and a count of causes over all failed rooms
- Every note says that cups get moved and blocks slip, so no branch learns the task's trick from its note alone.
- Main number: passes out of 100 after the second rewrite. Main comparison: steps against score only, paired by chat, exact sign-flip test. Others are looked at but not claimed as findings on their own.
- A program that does not run counts as 0. Its note is the error text, the same in every branch.
- All chats are reported. None are dropped, unless the API gives no answer after 8 tries (reported as missing).

Change made during the runs, 29 December 2026, after chats 1 to 3 had started and before any comparison was computed: 8 chats per model instead of 12, because scoring takes longer than expected on the machine used.

Added during the runs, 29 December 2026, after an outside review and before any comparison was computed over more than one complete chat: the final programs are also scored once on 100 rooms that no note ever came from (room set 1). Feedback and scoring on the same rooms could reward memorising. The unseen rooms are the number shown on the page; the standard 100 are reported beside it.

Added after seeing the standard-room results (so this part is exploratory): second-round programs are scored on the unseen rooms too, to ask whether keeping the best of three versions, chosen on the standard rooms, beats keeping the last one.

Added after the results were known and a reviewer pointed out the gap: two control branches from the same 16 first answers, two rewrites each. "blind": the note only asks for a better version, with no results and no hint. "hint": the same, plus the sentence that cups get moved and blocks slip. No results are shown in either. This tells rewriting, the hint and the feedback apart. Final programs are scored on the unseen and the standard rooms.
