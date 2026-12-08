# Implementation Planner

Made by the regional workforce to support schools. Schools do not use the planner directly:
regional staff work through it with a school's leaders and give the school the files it produces.

Choose the school type (primary F–6, secondary 7–12 or P–12) and its classes; the focus library then
lists only the focuses that suit that school, with year levels cut to the school's levels.
Pick a focus (or create your own), answer a few key questions, and the planner lays out the
cycles, meetings and learning walks term by term. From there you can download:

- an Excel implementation tracker
- action plans in the Partnership Plan format, for 5 weeks or a whole term (Word, or print / save as PDF)
- a staff one-pager
- calendar dates (.ics) for Outlook or Google Calendar

Plans are kept in the browser on the computer being used. Nothing is sent anywhere.
Connect a SharePoint or OneDrive folder on Home (drag it in from File Explorer) to back every plan
up automatically into Backups, restore from it on another computer, and save downloads into a folder
for each school and focus.
Use **Save my answers** in Your plan to keep a copy or move a plan to another computer.

## Using it

Open the published site (GitHub Pages) in Chrome or Edge and click **Install app** in the header
(or the install icon in the address bar) to add it as an app with its own window and icon.
Once installed it also opens offline, and picks up updates automatically when online.

You can also download `index.html` and open it directly; the single file works offline.

`manifest.webmanifest`, `sw.js` and `icons/` make the site installable. If you add files the
app needs offline, list them in `sw.js` and change its `VERSION`.

## Updating it

The page is built from the files in `src/`:

| File | What it holds |
|---|---|
| `src/templates.js` | The focus library: cycles, codified steps, look-fors, measures |
| `src/core.js` | Builds the plan and the Excel tracker (shared with `make.js`) |
| `src/app.js` | The interface, action plans, one-pager and downloads |
| `src/shell.html`, `src/style.css` | Page layout and styles |
| `src/vendor/exceljs.min.js` | ExcelJS 4.4.0, inlined so the tracker builds in the browser |

After changing anything in `src/`, rebuild and commit `index.html`:

```
python3 src/build.py
```

To build stand-alone trackers with default answers (needs Node):

```
cd src && npm install && node make.js tcr phonics
```
