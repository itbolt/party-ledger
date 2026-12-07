# The Party Ledger

A D&D 2024 character sheet, character builder and DM screen for one gaming group.
The website is only the nice-looking face of it: **all the data lives in a Google Sheet** that the DM owns.

## How it fits together

- **Website** (`index.html`, `app.js`, `srd.js`, `seed.js`, `config.js`): hosted on GitHub Pages.
- **Google Sheet**: the database. Tabs:
  - **Players**: name, key and role (`player` or `dm`). Each friend signs in to the website with their key.
  - **Characters**: one row per character. The summary columns (Name, Level, HP, Max HP, AC, the six scores, Conditions and so on) are the source of truth. Edit them in the sheet and the website follows. The full sheet is in the `Data (JSON)` column.
  - **Library**: classes, subclasses, species, backgrounds and spells your table adds.
  - **History**: saved versions of characters, used for restoring and for undeleting.
  - **DM**: the DM screen (initiative tracker, custom monsters).
- **Apps Script** (`apps-script/Code.gs`): a small script attached to the sheet that the website talks to.

## One-time setup (DM)

1. Open the Google Sheet, then go to **Extensions → Apps Script**. The script should already be there. If it isn't, paste in `apps-script/Code.gs`.
2. Choose the `setup` function in the toolbar and press **Run**. Google asks you to authorize the script; approve it. This creates the tabs and puts your DM key in the **Players** tab.
3. Press **Deploy → New deployment**, choose the type **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone

   Press **Deploy** and copy the **Web app URL**. It ends in `/exec`.
4. Put that URL in `config.js` between the quotes and commit. Alternatively, press **Connect a sheet** on the website, which only saves it in your own browser.
5. Open the website and sign in with your DM key.
6. Add each friend on the party page under **Players and keys**, then send them their key.

If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## Who can change what

- Players can edit only their own characters and Library entries.
- The DM can edit everything, give a sheet to another player, and run the DM screen.
- The Apps Script enforces these rules, so a player can't get around them.

## Notes

- The site checks the sheet for changes every 15 seconds while it's open.
- Rules content covers the free SRD 5.2 (CC-BY-4.0, Wizards of the Coast). It also includes short summaries of options from other official books, written in our own words for this group's private use. Keep the site link within your group.
