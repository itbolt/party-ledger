# The Party Ledger

A D&D 2024 character sheet, character builder and DM screen for one gaming group.
The website is only the nice-looking face of it: **all the data lives in a Google Sheet** that the DM owns.

## How it fits together

- **Website** (`index.html`, `app.js`, `srd.js`, `seed.js`, `config.js`): hosted on GitHub Pages.
- **Google Sheet**: the database. Tabs:
  - **One tab per character**, in the "DND Character Sheet" layout: sections marked with an `x` in column A (Character Identity, Ability Scores, Skills, Combat Information, Actions, Spellcasting, Equipment and so on). Edit anything in a character tab and the website follows. The website writes back into the same cells, adds rows when a list such as spells or gear grows, and never overwrites a cell that holds a formula.
  - **Blank Character** (optional): copy this tab in from your template spreadsheet. New characters are made by copying it, so they keep its formatting. Without it, the script builds a plain version of the same layout.
  - **Players**: name, key and role (`player` or `dm`). Each friend signs in to the website with their key.
  - **Characters**: the index. It records which tab belongs to which player, plus extra details the layout has no room for, such as feat choices and level-up history.
  - **Library**: classes, subclasses, species, backgrounds and spells your table adds.
  - **History**: saved versions of characters, used for restoring and for undeleting.
  - **DM**: the DM screen (initiative tracker, custom monsters).
- **Existing character tabs**: in any spreadsheet that uses this layout, right-click a tab, choose **Copy to → Existing spreadsheet**, and pick the ledger. The next time the site syncs, it picks the tab up. If the tab's Player cell matches a name in Players, that player owns it.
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

To update `Code.gs` later, paste in the new version and save. Then go to **Deploy → Manage deployments**, click the pencil, set **Version** to **New version**, and press **Deploy**. The URL stays the same.

## Who can change what

- Players can edit only their own characters and Library entries.
- The DM can edit everything, give a sheet to another player, and run the DM screen.
- The Apps Script enforces these rules, so a player can't get around them.

## Notes

- The site checks the sheet for changes every 15 seconds while it's open.
- Rules content covers the free SRD 5.2 (CC-BY-4.0, Wizards of the Coast). It also includes short summaries of options from other official books, written in our own words for this group's private use. Keep the site link within your group.
