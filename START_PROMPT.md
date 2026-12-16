# How to start

## One-time setup
1. Install Node.js (current LTS) and Python 3.
2. Unzip, then open the `desktop-pets` folder as your workspace in Antigravity.
3. Make sure Antigravity is up to date so it reads `AGENTS.md`.

## Paste this to begin
```
Read AGENTS.md, then LOG.md, TASKS.md, PRD.md and ARCHITECTURE.md.
Summarise the plan in five lines, then start at the first unticked task.
Work until the next STOP, then tell me exactly what to test and what I should see.
```

## Later prompts
**Continue after a passing check**
```
That all works. Log it and continue to the next STOP.
```
**Something is wrong**
```
At STOP {n}: I did {action}, expected {result}, and saw {what happened}.
Find the cause, fix it, add a test if it is logic, and log it.
```
**New chat**
```
Read AGENTS.md and LOG.md, then continue from the next unticked task.
```
**Art is ready**
```
My strips are in art/raw/. Do tasks 13 and 14.
```
