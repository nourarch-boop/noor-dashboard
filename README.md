# Noor Dashboard

Noor Dashboard is a browser-based project dashboard for Oysta By Richmind. Download and open `index.html` in a browser. No installation or server is required.

- Select a stage to enter actual and expected dates, add subcategories, and manage milestones.
- Click a timeline row to add a milestone. Click its colored bar to edit or delete it.
- Scroll over the chart to zoom. Drag with the middle mouse button to pan.
- Use **Download backup** to save a copy of your stages, subcategories, dates, and milestones. **Restore backup** loads that copy after confirmation.

The dashboard saves changes in the current browser when local storage is available. Project data entered in the browser stays local.

Each stage's status, progress bar and next-milestone line are worked out from its milestone dates and today's date: a stage is **Planned** until its first milestone starts, **In progress** once one has started, and **Complete** when every milestone has ended. Progress is the share of the stage's milestones that have ended. A stage with no milestones yet, such as IFC, shows **Planned**.

## Recovered project data

The recovered Oysta data is built into `index.html`, so a browser that has never used the dashboard opens with it: four Design milestones, two Tender milestones, two Construction milestones, and five Authority Approvals milestones recovered from the dashboard screenshots. The same data is also in `oysta-project-dashboard-recovered-backup.json`. To move later browser edits to another PC, select **Download backup**, open `index.html` on the other PC, and select **Restore backup**.
