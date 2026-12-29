# Web app databases

1. Create a dedicated empty Notion page. Connect an internal Notion integration with Read content and Insert content permissions to that page only.
2. In GitHub repository Settings → Secrets and variables → Actions, add two repository secrets. Use NOTION_TOKEN for the integration token and NOTION_PARENT_PAGE for the dedicated page URL or ID. Keep credentials out of source control and chat.
3. After the workflow is merged to main, run **Sync web apps from Notion** with **setup** checked once. This creates three child databases and imports the current public data with Publish checked. If interrupted, retry before editing anything. Setup recognises cards by deck and name, and locations by name and coordinates. Running setup later could restore removed records.
4. Confirm the initial counts of 46 cards, 10 food places and 4 Yishun locations. Run again with setup unchecked to test normal sync. It also runs every six hours. The standard GitHub Pages branch build is requested explicitly after bot pushes.

Keep database titles and property names unchanged. Add new rows with Publish unchecked until ready. Checked rows are public on the website and in Git history. Unchecking removes them from the next successful export, but earlier commits remain accessible. Extra properties and page bodies are ignored. Draw history stays in each browser.

Each deck needs at least one named card with a description. Names must be unique within each deck. Both maps need at least one location with valid coordinates. Yishun ratings are optional integers from 1 to 5. A validation failure stops the entire update before commit. Check Actions logs and fix the record before retrying.

Run the simulated integration tests from the repository root with `node .github/notion/test.mjs` using Node 22 or newer. The tests use a temporary copy of the app data.
