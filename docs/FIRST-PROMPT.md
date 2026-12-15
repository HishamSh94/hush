# First prompt for Claude Code

Open a terminal in this project folder, type `claude`, then paste:

---
Read CLAUDE.md, TASKS.md and docs/DECISIONS.md.
I am not a developer. We are at Step 0.

1. Check what is installed on my computer (Node, Git, pnpm) and tell me in plain language what is missing and how to install it.
2. Check that this folder is a git repository and connected to my GitHub repo. If not, guide me.
3. Tick off finished Step 0 items in TASKS.md.
4. Then propose the exact plan for Step 1 (prototype) as 6 to 8 small steps, and wait for my OK before writing code.
---

## At the start of every later session, paste:
Read CLAUDE.md and TASKS.md. Continue from the next unchecked task. Explain in plain language, work in small steps, tell me how to test it.

## When something breaks, paste:
It failed. Here is the exact error (or screenshot): ...
What I did: ...
What I expected: ...
