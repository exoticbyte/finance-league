# What Can Go Wrong

Each risk, what already guards against it, and what is left.

## Wrong Numbers

| Risk                                           | Guard                                                                                   | What's left                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A typing mistake in revenue                    | Checks for gaps, negatives and fivefold jumps. `fetch_revenue.py` compares with the SEC | A small mistake at a company whose filing tags don't match                          |
| A purchase makes growth look better than it is | `deals.csv` and `counted_growth.csv` take it out, with the source                       | A purchase nobody has added yet. New quarters arrive by themselves, new deals don't |
| Investment firms' revenue swings with markets  | They stand level with their conference until fee growth is on file                      | Apollo is still waiting for that figure                                             |
| A conference with too few public companies     | Fewer than three figures uses the whole league's median                                 | Hedge Funds, with one public firm, is compared with everyone                        |
| A company history is wrong                     | Every chapter and key figure links to a page that supports it, and a test enforces it   | Pages that change or disappear                                                      |

## Things That Stop Working

| Risk                             | Guard                                                                                       | What's left                                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| The SEC is down or slow          | Each company is tried separately, and yesterday's data stays online                         | None worth fixing                                                                                            |
| New figures fail a check         | They are left out, the old ones stay, and the run is marked failed so GitHub sends an email | Somebody has to look. One company that stops reporting blocks new quarters for all until its row is reviewed |
| TradingView changes or goes away | The site works without prices                                                               | Prices disappear until it's fixed                                                                            |
| A test tool changes              | Exact versions in `package-lock.json`, updates suggested monthly                            | Read the suggestions                                                                                         |
| GitHub turns the schedule off    | It does this after 60 days without activity in a public repository                          | Press Run Workflow to wake it up                                                                             |

## Security

| Risk                                        | Guard                                                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Code hidden in a headline or a profile name | The `html` helper turns everything it's given into plain text. Tests try it with real attacks                                              |
| Code that gets in anyway                    | The public page's security policy refuses scripts from anywhere but the site and TradingView, and there is nowhere for it to send anything |
| Leaked keys                                 | There are none. The SEC needs only a name and email, kept as a GitHub secret                                                               |
| A poisoned update to a tool                 | Tools only build and test. The sign-in library is the one package visitors download                                                        |
| Cheating in the games                       | Possible, because scores are kept in the player's own browser. The coins are worth nothing                                                 |
| Someone reads or changes another account    | Row-level security in PostgreSQL, tested with two accounts trying to reach each other. The public key only identifies the project          |

TradingView's script runs with the same access as the site's own, which is normal for a widget but worth knowing: it could read what the browser holds, including the signed-in session. An account holds an email address and game progress, nothing financial. If accounts ever hold more, drop the widget or move it to a page of its own.

## Accounts

| Risk                             | Guard                                                             | What's left                                                                 |
| -------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Supabase pauses a free project   | It emails first, after about a week with almost no activity       | Restore it from the dashboard, or move to a paid plan                       |
| Confirmation emails don't arrive | Email sign-up stays off until a mail sender is set up             | Supabase's own sender only reaches the project's team, so Google goes first |
| Supabase is down                 | The site works for guests, and says so when an account can't load | Progress made in that time waits in the browser                             |

## Legal

Not legal advice. The site says it isn't investment advice, has no ties to the companies, uses names and tickers only to identify them, and shows no logos. The games use worthless coins with no prizes, which keeps them away from gambling rules. Prizes, real money or ads would need legal advice first, and a different host, because GitHub Pages isn't meant for running a business.

## If Many People Show Up

The files are small and don't change per visitor, so GitHub's network handles crowds. GitHub Pages has a soft limit of 100 GB a month. A first visit is about 310 KB, so that's roughly 300,000 first visits. Past that, move `dist/` to Cloudflare Pages or Netlify, with no code to change.
