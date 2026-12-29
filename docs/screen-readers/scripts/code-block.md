# Code block: listening script

A command or configuration to read and copy, not to edit: a `<pre role="group">` named by its label, one Tab stop so
the keyboard can scroll it, `dir="ltr"` and `translate="no"`. Copy is the product's own button with a polite result
beside it (decisions/0060, 0061).

**Where:** http://localhost:5180/#page=components&locale=en&example=code-block, heading "Code block" (the "Copy" example is under the
matrix). Also the Diagram workspace's "Connect an agent…" dialog.

## Setup

- NVDA + Firefox, NVDA + Chrome (Windows); VoiceOver + Safari (macOS).
- Tab, then read the block's text in browse mode (NVDA: Down arrow inside it; VoiceOver: VO+Shift+Down to enter).

## Steps

1. **Do:** Tab to the first block ("fits"). **Expect:** "Command, grouping" (the label is the name), then on reading
   "pnpm check".
2. **Do:** Tab to "Command for Claude Code" (one long line). **Expect:** "Command for Claude Code, grouping"; Right
   arrow (NVDA in focus mode may not scroll it: note it) and reading the text gives the whole command, including the
   quoted path.
3. **Do:** read "Setup for other clients" in browse mode. **Expect:** each line of the JSON as a line; braces and quotes
   read per the punctuation level (set NVDA punctuation to "most" or "all" to check them).
4. **Do:** read "Path" (Japanese). **Expect:** `D:\安全ケース\ブレーキ\braking-制動.sacm` read in order, left to right.
5. **Do:** Tab to "Copy" under the matrix. **Expect:** "Copy: Command for Claude Code, button". Enter. **Expect:** "Copied."
   said once (or "Could not copy. Select the text and copy it yourself." where the clipboard is refused). Enter again:
   said again.
6. **Do:** in the Diagram workspace, open File > "Connect an agent…" in its menu bar. **Expect:** the
   dialog's name and its description "Copy what your agent needs. …", then the same blocks and Copy buttons.

## Results

Write what was said, word for word where it matters, then pass / fail.

- NVDA: ____  Firefox: ____  Chrome: ____  Windows: ____
- VoiceOver / Safari on macOS: ____ / ____
- Date: ____  Tester: ____  Language: English

| Step | NVDA+Firefox | NVDA+Chrome | VoiceOver+Safari | Notes |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| 6 | | | | |
