# Finance League

96 finance companies, ranked like sports teams. Each has a record, a conference, a leadership team and a history, and three games let you test what you know about them.

The question behind it: **who is growing faster than the companies they actually compete with?** A bank growing 8% can be having a better year than a fintech growing 20%, and ranking everyone on one number hides that.

- **Python** collects revenue from SEC filings and checks it
- **SQL** turns it into standings, streaks, playoffs and scorecards
- **JavaScript** draws the site, with no framework

```
SEC filings ─► pipeline/data/*.csv ─► SQLite ─► build/site-data.json ─► the website
                                      (11 SQL files)      ▲
                              content/*.json ─────────────┘
```

## Run It

You need [Node](https://nodejs.org) 22 or newer and [Python](https://www.python.org/downloads/) 3.12 or newer.

```
npm install
npm run dev
```

Then open http://localhost:8000.

| Command          | What it does                                                           |
| ---------------- | ---------------------------------------------------------------------- |
| `npm run data`   | Rebuilds the database and the site's data from the CSV files           |
| `npm run build`  | Makes the finished website in `dist/`                                  |
| `npm test`       | Runs every test. The first time, run `npx playwright install chromium` |
| `npm run lint`   | Checks style and structure                                             |
| `npm run format` | Fixes the style                                                        |

## Where Things Are

| Folder      | What's inside                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| `pipeline/` | The Python scripts, the SQL and the CSV files. Start here                                                             |
| `content/`  | The words: one file per company, plus conferences, sources and legal text                                             |
| `site/`     | The website: `src/` is the code, `styles/` the design                                                                 |
| `tests/`    | Tests for the website. The Python ones are in `pipeline/tests/`                                                       |
| `database/` | The accounts table and its access rules, for Supabase                                                                 |
| `docs/`     | [How it fits together](docs/architecture.md), [every data field](docs/data.md) and [what can go wrong](docs/risks.md) |

## How the Ranking Works

A team's margin is its revenue growth over the past year, minus the typical (median) growth in its own conference.

Goldman Sachs grew 23.0% in the third quarter of 2026. The typical investment bank grew 10.2%. Goldman's margin is +12.8, among the top five of 79.

- Growth that was bought, one-time gains and swings in the value of investments don't count. Each case is on file with its source.
- Margins stop at 20 points either way, so one freak quarter can't decide the league.
- Ties go to the team that has won more of its quarters, where a win is more revenue than the quarter before.

The whole rule is in [`pipeline/sql/05_margins.sql`](pipeline/sql/05_margins.sql).

## Accounts

Visitors can play as a guest or sign in with Google or an email address. [Supabase](https://supabase.com) handles the sign-in and keeps one saved profile per account, behind row-level security.

To set it up, run [`database/accounts.sql`](database/accounts.sql) in a new Supabase project, turn on the Google provider there, and put the project's address and publishable key in `site/account-service.json`. While that file is empty, profiles are kept in the visitor's browser.

## Tests

| Kind          | What it proves                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Python        | The SQL agrees with a second calculation in plain Python, and every company's file is complete  |
| Unit          | The site's own ranking matches the SQL for every team, every bracket and every pair             |
| Accounts      | Signing up, in and out, and that nobody can reach anyone else's profile, checked in PostgreSQL  |
| Pages         | Every tab of all 96 teams opens with no error and no blank label                                |
| Layout        | Nothing overlaps, runs off the screen or is cut short, from a 320-pixel phone to a wide monitor |
| Accessibility | WCAG 2.2 AA, keyboard use, screen reader announcements and tap sizes                            |
| Safety        | Code hidden in a headline or a profile name stays text, and damaged data doesn't break a page   |

GitHub runs them on every change, and nothing goes online unless they pass.

## Credits

Font: [Special Gothic](https://github.com/alistairmccready/Special-Gothic), under the SIL Open Font License. Figures come from company filings and news reports, linked on each page. Company names and tickers belong to their owners. Nothing here is investment advice.
