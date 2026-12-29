# How It Fits Together

## The Pipeline

```
pipeline/data/*.csv      facts, one table per file, every row with its source
        │  pipeline.py loads them into SQLite and runs sql/01 to sql/11 in order
        ▼
build/league.db          the database, rebuilt from nothing every time
        │  sql/11_checks.sql returns one row per problem; any row stops everything
        ▼
build/league.json        the results
        │  site_data.py adds content/*.json
        ▼
build/site-data.json     the one file the website reads
```

Rebuilding from nothing means the same files always give the same answer, and there is no old database to go out of date.

The SQL files read in order, each building on the one before:

| File                          | Makes                                                             |
| ----------------------------- | ----------------------------------------------------------------- |
| 01_schema                     | The empty tables, with rules such as "a date must be a real date" |
| 02_quarter_results            | Win or loss for every quarter, and growth                         |
| 03_streaks                    | Current winning and losing streaks                                |
| 04_seasons                    | Which quarter is the current season, and which growth counts      |
| 05_margins                    | Typical growth per conference, and each team's margin             |
| 06_standings                  | The league table                                                  |
| 07_playoff_field, 08_bracket  | The 16 playoff teams, and the bracket played out                  |
| 09_scorecard_and_head_to_head | Bank and insurance scorecards, and every pair of teams compared   |
| 10_game_day                   | Upcoming reports, with the number to beat                         |
| 11_checks                     | The data checks                                                   |

## The Website

One page and one script. The address after `#` says what to show, so `#jpmorgan` is a team and `#play-five` is a game.

The code is in seven folders. **Each may use the ones above it, never the ones below.** `npm run lint` fails if a file breaks this.

| Folder    | Job                                                  | Knows about the page? |
| --------- | ---------------------------------------------------- | --------------------- |
| `lib/`    | Small tools: dates, formatting, storage, safe markup | A little              |
| `data/`   | The teams, the ranking, the news, the playoffs       | No                    |
| `market/` | Share prices and market hours                        | No                    |
| `games/`  | The rules, coins, profile and results                | No                    |
| `ui/`     | Pieces used on many pages: crests, tables, charts    | Yes                   |
| `pages/`  | One file or folder per page                          | Yes                   |
| `app/`    | The frame: address changes, search, sidebar, ticker  | Yes                   |

`main.js` starts it all and connects the layers. Four files that only hold "what is showing right now" (`state.js` in three folders, and `games/rules.js`) can be read from anywhere.

**A click, start to finish.** `main.js` listens once for the whole page. Each page exports an object of handlers, such as `"[data-follow]": (button) => …`. A click runs the handler whose selector matches, the handler changes the state, and the page is drawn again from it. Nothing on the page is ever patched to match the state by hand, except prices, which change too often to redraw everything.

**Styles** mirror the code: a file per component, sizes and colors as variables in `base/tokens.css`.

## Two Homes, One Codebase

|               | Public site                                         | Private page                     |
| ------------- | --------------------------------------------------- | -------------------------------- |
| Built by      | `npm run build`                                     | `node tools/build.mjs --single`  |
| New headlines | `live.json`, refreshed by GitHub                    | A shared database                |
| Profiles      | In the browser for guests, in Supabase for accounts | Saved to their account           |
| Leaderboard   | None                                                | Shared                           |
| Prices        | A TradingView panel                                 | A live connection to Twelve Data |

`lib/environment.js` decides which one it is, and everything private is optional: if a connection fails, the rest of the page carries on.

## Decisions and Trade-Offs

**No framework.** The site is mostly reading: one data file in, markup out. React would add a dependency for little gain. The cost is that redrawing is managed here. With several contributors, or pages that each hold a lot of state, React would be the better choice.

**SQLite, not a server database.** 672 rows of revenue fit in a file. It needs no setup and runs the same everywhere. A server would be right once several programs had to write at the same time.

**Everything is worked out ahead of time.** Visitors download finished files, so there is no server to crash, pay for or break into, and GitHub's network absorbs a sudden crowd. The cost is that data is as fresh as the last scheduled run, up to 6 hours on a weekday and longer overnight.

**The ranking exists twice.** SQL makes the official one. The browser repeats the sum, because the private page can receive a new quarter while it is open. Two versions of a rule can drift apart, so tests compare all 79 teams, all three brackets and every pair.

**Median, not average.** One company growing 500% would drag its conference's average up and make seven others look bad. The median ignores it.

**Margins capped at 20 points.** Without a cap the ranking is a list of the strangest quarters. With it, several teams tie at the top and bottom, which is what the tie-breakers are for.
