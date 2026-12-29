# Portfolio site

The source of Michael Blackwell's portfolio site. Plain HTML, CSS and JavaScript, with no build step, outside scripts or trackers.

- `index.html` is the landing page and `projects.html` is the board. Each project has its own page.
- `assets/comic/` holds the sample comic for Dummy Book, one picture per page.
- `root-words.html` grows any English word as a tree. `assets/root-words.js` draws it and adds the switch that makes words clickable on every page. The word histories in `assets/words/` come from Wiktionary and are under CC BY-SA 4.0, see the note in that folder.
- `assets/data.js` holds the figures, taken from the project repositories.
- `assets/site.js` runs the interactive pieces, and `assets/style.css` holds the look.
- `assets/counters.js` arranges the counters on the landing page into a picture for each question. `assets/map.js` holds the spots for the map.
- The typeface is Jost, used under the SIL Open Font License (`assets/Jost-OFL.txt`). Rollout Training still uses Bricolage Grotesque, under the same license (`assets/BricolageGrotesque-OFL.txt`). Old words are set in a small cut of Gentium, renamed, under the same license (`assets/OldWordsSerif-OFL.txt`).

## Maintenance

Run `python3 scripts/refresh.py ../maryland-rent-vs-pay ../medicare-part-d-drug-spending ../maryland-medicaid-eligibility` after rebuilding the three analysis exports. The script keeps local outlines and tax brackets. Review those whenever the tax year changes. Run `node tests/check.js` before deploying.

Each project loads its own script. The full comic app in book/ is a static build of Dummy Book. The floor planner lives in fit/. Keep the public resume limited to email and LinkedIn.
