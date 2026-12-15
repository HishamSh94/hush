# Step 0 - Setup guide (beginner friendly)

Goal of Step 0: your computer, accounts and project folder are ready, so that Claude Code can start building.
Time needed: 2 to 4 hours, spread over a few days is fine.

---

## 1. Check your Claude plan

Claude Code needs a paid Claude plan (Pro, Max, Team or Enterprise) or a Console account.
The free claude.ai plan does not include Claude Code. Check your plan at claude.ai, Settings.

## 2. Install the basics

| Tool | What it is for | Where to get it |
|---|---|---|
| Node.js (LTS version) | Runs the game server and web apps | https://nodejs.org (choose the "LTS" download) |
| Git | Saves versions of your project | https://git-scm.com (Windows users: this also gives "Git Bash") |
| VS Code (optional) | A viewer/editor for project files | https://code.visualstudio.com |

Accept the default options in each installer. Restart your computer if an installer asks.

To check, open a terminal and run each line. Each one should print a version number:

    node --version
    git --version

How to open a terminal:
- Windows: press the Windows key, type "PowerShell", press Enter.
- Mac: press Cmd+Space, type "Terminal", press Enter.

## 3. Install Claude Code

Follow the official instructions for your system here (they are kept up to date):
https://code.claude.com/docs/en/setup

Two ways to use it:
- Terminal version: you install it, then type `claude` inside your project folder.
- Desktop app (Code tab): a graphical version with no terminal needed. The same docs link explains how to get it.

Either is fine for this project. If you are new to terminals, the desktop app is the gentler start.

After installing, check it works:

    claude --version
    claude doctor

The first time you run `claude`, it opens your browser so you can log in with your Claude account.
Windows note: Claude Code runs natively on Windows. Installing Git for Windows (step 2) is recommended.

## 4. Create your GitHub account and repository

GitHub keeps a safe online copy of your project, so nothing is ever lost.
1. Sign up at https://github.com.
2. Click New repository. Name it (for example `party-platform`). Choose **Private**. Do not add a README.
3. Keep the page open; you will need the repository address (it looks like https://github.com/YOURNAME/party-platform.git).

## 5. Set up the project folder

1. Unzip `party-platform-starter-kit.zip` into a folder, for example `Documents/party-platform`.
2. Open a terminal inside that folder.
   - Windows: open the folder in File Explorer, click the address bar, type `powershell`, press Enter.
   - Mac: right-click the folder, choose "New Terminal at Folder" (or `cd` into it).
3. Tell Git who you are (once per computer; use your own name and email):

       git config --global user.name "Your Name"
       git config --global user.email "you@example.com"

4. Save the first version and send it to GitHub (replace the address with yours):

       git init
       git add .
       git commit -m "Step 0 starter kit"
       git branch -M main
       git remote add origin https://github.com/YOURNAME/party-platform.git
       git push -u origin main

   GitHub may open a browser window asking you to log in. That is normal.

## 6. Accounts: now versus later

| Account | When | Notes |
|---|---|---|
| Claude (paid plan) | Now | Needed for Claude Code |
| GitHub | Now | Free private repositories are available |
| Domain name | Step 5 | Pick the name first and check trademarks (see docs/DECISIONS.md) |
| Hosting for the server and web apps | Step 5 | Claude will compare options and costs with you before you pay |
| Supabase (database and login) | Phase 2 | Not needed in Phase 1 |
| Google Play Console | Phase 2 | One-time registration fee; identity verification can take time, so start early |
| Apple Developer Program | Phase 2 | Yearly fee; only if you want the iPhone app |
| Stripe (payments) | Phase 2 | Business details and bank account required |

Do not pay for anything yet. Claude will tell you when each one is needed.

## 7. Prepare test devices

Fill in `docs/DEVICES.md`. You need at minimum:
- Your computer (acts as the host in early tests)
- One or two phones (one iPhone and one Android is ideal)
- A TV or streaming box on the same Wi-Fi, if you have one (a TV browser or a Google TV device)
- A stable Wi-Fi network (during tests, the phone and computer should be on the same one)

Testing on real phones and a real TV is the one job Claude cannot do for you, so this matters.

## 8. Answer the open decisions

Open `docs/DECISIONS.md` and answer the open questions as best you can. "I don't know yet" is a fine answer;
Claude will help you decide.

## 9. Start your first Claude Code session

1. Open a terminal in the project folder (or open the folder in the desktop app).
2. Start Claude Code (`claude`).
3. Open `docs/FIRST-PROMPT.md`, copy the first prompt and paste it in.
4. Claude will check what is missing on your computer, then propose the Step 1 plan. Reply OK when you are happy.

## 10. How to work every day

- Start each session with the "start of session" prompt from docs/FIRST-PROMPT.md.
- Work on one small task at a time. Ask Claude to explain anything you do not understand.
- When something breaks, paste the exact error message or a screenshot. Do not paraphrase it.
- End each session by asking Claude to update TASKS.md and commit the work.
- Come back to this chat any time to review decisions, plan the next step or get unstuck.

## Step 0 is finished when

- [ ] `node --version`, `git --version` and `claude doctor` all work
- [ ] The project is on GitHub (private)
- [ ] docs/DEVICES.md and docs/DECISIONS.md are filled in
- [ ] You ran the first prompt and Claude has proposed the Step 1 plan
