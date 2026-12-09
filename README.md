# Noor Dashboard

Noor Dashboard is the project stage and timeline dashboard for Oysta By Richmind. It runs as a small website on the office PC: everyone opens the same web link in a browser, signs in with the dashboard password, and sees and edits the same data, which is kept on the office PC.

- Select a stage to enter actual and expected dates, add subcategories, and manage milestones.
- Click a timeline row to add a milestone. Click its colored bar to edit or delete it.
- Scroll over the chart to zoom. Drag with the middle mouse button to pan.
- Use **Download backup** to save a copy of your stages, subcategories, dates, and milestones. **Restore backup** loads that copy after confirmation.

Each stage's status, progress bar and next-milestone line are worked out from its milestone dates and today's date: a stage is **Planned** until its first milestone starts, **In progress** once one has started, and **Complete** when every milestone has ended. Progress is the share of the stage's milestones that have ended. A stage with no milestones yet, such as IFC, shows **Planned**.

## Running it on the office PC

Needs [Node.js](https://nodejs.org) and, for the web link, [Tailscale](https://tailscale.com). No other installation.

1. **Set the password:** double-click **`Set-Password.bat`** and type the password twice. Only a scrambled (hashed) form is kept, in `data/password.json`. Run it again any time to change the password; that signs everyone out.
2. **Start the dashboard:** double-click **`Start-Dashboard.bat`**. The server runs in a minimised window called *Noor Dashboard server*; closing that window stops the dashboard for everyone. On the office PC it is at `http://localhost:4790`.
3. **Publish the web link (once):** with Tailscale signed in on the office PC, run `tailscale funnel --bg 4790` in a terminal. Tailscale prints the link (`https://<pc-name>.<tailnet>.ts.net`); it works from any browser, anywhere, with nothing to install, and it stays published after restarts.

To start the dashboard automatically, a shortcut to `Start-Dashboard.bat background` sits in the Windows Startup folder; `background` starts it without opening a browser. The office PC has to be on and awake for the link to work.

### Where the data is

Everything lives in the `data` folder next to the files, on the office PC only; it is never sent to GitHub:

- `data/dashboard.json`: the shared stages and milestones.
- `data/backups/`: the first copy of each day, before it was changed. To go back to a day, stop the dashboard, copy that file over `data/dashboard.json`, and start it again.
- `data/password.json`: the password hash.

If two people save at the same time, the second one sees the other person's version and is asked to make their change again, so nobody's change is silently overwritten. Signing in lasts 30 days on each browser. Five wrong passwords in a row lock that connection out for 15 minutes.

## Without the server

`index.html` also works on its own: download it and open it in a browser. It then saves changes in that browser only.

## Recovered project data

The recovered Oysta data is built into `index.html`, so a new dashboard opens with it: four Design milestones, two Tender milestones, two Construction milestones, and five Authority Approvals milestones recovered from the dashboard screenshots. The same data is also in `oysta-project-dashboard-recovered-backup.json`.
