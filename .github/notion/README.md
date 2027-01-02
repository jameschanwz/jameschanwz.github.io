# The Proteus Files

Share the database titled The Proteus Files with the read-only connection used by NOTION_TOKEN. Each published row needs a unique File No. (text), Name (title), Description (text) and one Notion upload in Image (PNG, JPEG or WebP). Lore is optional text. Deck is ignored. Check Publish only for public cards. Uncheck it to keep a draft. Keep at least one active card.

Run **Publish site with Proteus cards from Notion** on main after edits. The first deployment also reads Notion when files.json is absent. The build copies published artwork and a public files.json manifest to the Pages artifact, excluding private links and credentials. Subsequent main pushes and Yishun updates reuse the live files. An invalid build leaves the last deployment in place. History stays in the browser.

For local development copy apps, index.html and CNAME into _site, run node .github/notion/proteus.mjs with NOTION_TOKEN set and serve _site. Run node .github/notion/proteus-test.mjs for offline validation.

# Yishun Coffee & Playgrounds

1. Use the existing Yishun database. Connect an internal integration with Read content and Insert content access to this database.
2. Add NOTION_TOKEN (integration token) and NOTION_DATABASE_ID (database link or ID) to the GitHub repository under Settings → Secrets and variables → Actions. Keep credentials out of source control and chat.
3. Once merged, run **Sync Yishun map from Notion** on main with **setup** checked. It checks the existing schema and imports the two coffee shops and two playgrounds with Publish checked. If interrupted, retry before editing. Setup recognises records by name and coordinates. Running setup after editing could restore removed records.
4. Verify the four rows. Run again with setup unchecked to synchronise published locations to the site. For future updates, manually run **Sync Yishun map from Notion** on main with setup unchecked. There is no scheduled sync.

Use Name (title), Type (select), Latitude, Longitude and Rating (numbers), Review and Visited (text), and Publish (checkbox). Fill in Name, Type (coffee or playground), Latitude and Longitude. Rating accepts 1 to 5 or blank. Review and Visited are optional text. Check Publish only when ready to make a row public on the website and in Git history. Unchecking removes it from the next successful export. Earlier commits remain accessible.

The workflow validates all published rows before writing apps/yishun-map/places.js. Empty exports and invalid rows leave the previous map in place. Check Actions logs and fix the record before retrying. Changes made directly to the generated file will be replaced on the next sync.

Run simulated tests from the repository root with `node .github/notion/test.mjs` using Node 22 or newer.
