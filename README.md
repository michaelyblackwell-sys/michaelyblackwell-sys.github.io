# Portfolio site

The source of Michael Blackwell's portfolio site. Plain HTML, CSS and JavaScript; most pages are served as static files with no application build step. Cloudflare Web Analytics measures aggregate visits and page performance. Same Page, Dry Run and Ripple also use anonymous daily action counts (with opt-out); imported data, file names and contents are not collected. Some external fonts and hosting assets may load.

- `index.html` is the landing page and `projects.html` is the board. Each project has its own page.
- `assets/comic/` holds the sample comic for Dummy Book, one picture per page.
- `root-words.html` grows any English word as a tree. `assets/root-words.js` draws it and adds the switch that makes words clickable on every page. The word histories in `assets/words/` come from Wiktionary and are under CC BY-SA 4.0, see the note in that folder.
- `assets/data.js` holds the figures, taken from the project repositories.
- `assets/site.js` runs the interactive pieces, and `assets/style.css` holds the look.
- `assets/counters.js` arranges the counters on the landing page into a picture for each question. `assets/map.js` holds the spots for the map.
- The main homepage uses Inter; several project pages use Jost, used under the SIL Open Font License (`assets/Jost-OFL.txt`). Rollout Training still uses Bricolage Grotesque, under the same license (`assets/BricolageGrotesque-OFL.txt`). Old words are set in a small cut of Gentium, renamed, under the same license (`assets/OldWordsSerif-OFL.txt`).

## Maintenance

Run `python3 scripts/refresh.py ../maryland-rent-vs-pay ../medicare-part-d-drug-spending ../maryland-medicaid-eligibility` after rebuilding the three analysis exports. The script keeps local outlines and tax brackets. Review those whenever the tax year changes. Run `node tests/check.js` before deploying.

Each project loads its own script. The full comic app in book/ is a static build of Dummy Book. Comic Panels is a separate native Mac editor case study at comic-panels.html (the original app release was named Comic Pages). The floor planner lives in fit/. Keep the public resume limited to professional contact links; verify all PDF link annotations and the evidence behind every project metric. Public Clean Room and Will It Fit are restricted demonstration builds; never deploy their private full source editions to this repository.

## Evidence and project versions

Project pages describe inputs, verification and limitations. The public Clean Room demo uses entirely fictional sample data; the 39-test result refers to the full private edition. Will It Fit's public demo passes 4,774 geometry assertions against its actual bundled engine (`node tests/fit-public.test.cjs`); private creation and restoration functions remain excluded. Analysis source repositories publish data provenance and query outputs. Fictional simulations are not reported as realized business impact.

