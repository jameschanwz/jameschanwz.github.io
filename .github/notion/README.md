# The Proteus Files

Share the private database titled The Proteus Files with the read-only connection used by NOTION_TOKEN. Give it a unique title within that connection. Columns are Name (title), Deck (select), Description (text) and Publish (checkbox). Only checked cards go to the public site. Keep at least one card per deck and a unique name within each deck.

Use GitHub Actions as the Pages source. Run **Publish site with Proteus cards from Notion** on main to refresh the website after edits. Main branch pushes and manual Yishun updates reuse the last public deck from the site without querying the Proteus database. An invalid or unavailable published file stops the build. A failed manual refresh leaves the previous deployment in place. Draws and history stay in the browser. The generated cards.js is public in the deployed site and Pages artifact, and is never committed by this workflow. Older commits still contain historical decks.

For local development copy the site into _site, then run node .github/notion/proteus.mjs with NOTION_TOKEN set and serve _site. Run node .github/notion/proteus-test.mjs for offline validation.

# Yishun Coffee & Playgrounds

1. Use the existing Yishun database. Connect an internal integration with Read content and Insert content access to this database.
2. Add NOTION_TOKEN (integration token) and NOTION_DATABASE_ID (database link or ID) to the GitHub repository under Settings → Secrets and variables → Actions. Keep credentials out of source control and chat.
3. Once merged, run **Sync Yishun map from Notion** on main with **setup** checked. It checks the existing schema and imports the two coffee shops and two playgrounds with Publish checked. If interrupted, retry before editing. Setup recognises records by name and coordinates. Running setup after editing could restore removed records.
4. Verify the four rows. Run again with setup unchecked to synchronise published locations to the site. For future updates, manually run **Sync Yishun map from Notion** on main with setup unchecked. There is no scheduled sync.

Use Name (title), Type (select), Latitude, Longitude and Rating (numbers), Review and Visited (text), and Publish (checkbox). Fill in Name, Type (coffee or playground), Latitude and Longitude. Rating accepts 1 to 5 or blank. Review and Visited are optional text. Check Publish only when ready to make a row public on the website and in Git history. Unchecking removes it from the next successful export. Earlier commits remain accessible.

The workflow validates all published rows before writing apps/yishun-map/places.js. Empty exports and invalid rows leave the previous map in place. Check Actions logs and fix the record before retrying. Changes made directly to the generated file will be replaced on the next sync.

Run simulated tests from the repository root with `node .github/notion/test.mjs` using Node 22 or newer.
