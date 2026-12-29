# Every Data Field

`build/site-data.json` is made by `pipeline/site_data.py`. An empty field is left out, so a missing one means "not known". A test fails if a field is added without being described here.

Dates are `2026-09-30`, quarters are named by the day they end, and revenue is in millions of U.S. dollars. Teams and conferences are referred to by `slug`, a short name such as `jpmorgan`.

## The Top Level

| Field              | What it holds                                                                      |
| ------------------ | ---------------------------------------------------------------------------------- |
| `builtOn`          | The day the file was made                                                          |
| `conferences`      | The 12 conferences, in display order                                               |
| `teams`            | The 96 teams                                                                       |
| `waysToEarn`       | Each way a finance company makes money: who pays, how it is priced, and an example |
| `brackets`         | The playoffs for each season                                                       |
| `headToHead`       | How many categories each team wins against every other                             |
| `scorecards`       | Bank and insurance measures                                                        |
| `reportSchedule`   | Upcoming earnings dates                                                            |
| `adjustments`      | What is left out of growth, and why                                                |
| `sources`, `legal` | The text of the Sources, Terms and Privacy pages                                   |

## A Team

From the database:

| Field                        | Meaning                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slug`, `name`, `ticker`     | Private firms have no ticker                                                                                                                      |
| `conference`, `headquarters` |                                                                                                                                                   |
| `revenueSource`              | `sec` when it was read from the filing itself, `sa` when it came through Stock Analysis                                                           |
| `quarters`                   | `end`, `revenue`, and `profit` where it has been collected                                                                                        |
| `result`                     | The SQL's figures for the latest quarter: `quarterEnd`, `yearGrowth`, `quarterGrowth`, `streak`, `wins`. Missing for teams without public revenue |

From `content/teams/`:

| Field                            | Meaning                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| `color`                          | The team's color. The site works out readable text and lighter shades from it               |
| `code`                           | The letters on a private firm's crest                                                       |
| `tagline`, `summary`, `business` | One line, a short introduction, and how it makes money                                      |
| `website`, `careers`             | `careers.jobs` and `careers.students` are links                                             |
| `founded`, `origin`, `knownFor`  | `origin` is who started it                                                                  |
| `rival`                          | The slug of its main rival                                                                  |
| `story`                          | Chapters: `kind`, `year`, `title`, `text`, `source`. One has `isDefining`                   |
| `figures`                        | Key people: `name`, `role`, `text`, `source`                                                |
| `income`                         | Its ways of earning. `kind` points into `waysToEarn`                                        |
| `people`                         | The lineup: `name`, `role`, `since`, `source`, and `checked`, the day it was last confirmed |
| `moves`                          | People arriving (`in`), leaving (`out`), promoted (`up`) or in a new post (`new`)           |
| `plans`                          | What's next: `when`, `text`, a link, and `until`, the day it stops showing                  |
| `inIndexSince`                   | The year it joined the S&P 500                                                              |
| `annualRevenue`                  | For private firms that publish a yearly figure                                              |
| `revenueNote`                    | A warning about how to read its revenue                                                     |
| `soldTo`                         | The buyer, if it has been or is being bought                                                |
| `setbacks`, `closerLook`         | Bad news with dates, and a longer report. Only Coinbase has these                           |
| `sources`                        | Extra links for the page                                                                    |

## A Bracket

`field` lists the 16 teams with their `seed`, their three `margin` figures and `isLeader`, which is true for a conference leader. `firstOut` is the next four. `rounds` holds each game: `seedA`, `seedB`, their points, and the `winner`'s seed.

## Head to Head

`order` lists the ranked teams. `wins.fico` is a string with one digit per team in that order: the number of categories, out of six, that FICO wins against it. That keeps all 6,162 pairings in about 8 KB.

## Adjustments

| Field              | Meaning                                                                                                                                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `counted`          | For a team and quarter, the growth that counts instead of the reported one. `basis` is `company` when the company published it and `calculated` when it was worked out from the filing. `movedQuarter` means it also distorts the comparison with the last quarter |
| `deals`            | Purchases, with the day each closed                                                                                                                                                                                                                                |
| `investmentDriven` | Firms whose revenue includes gains and losses on their own funds, with the source                                                                                                                                                                                  |

## Live Data

`site/live.json` is separate, so the site can pick up news without being rebuilt. `headlines` are stories with a `slug`, `title`, `date`, `source` and `url`. `pulse` says when they were last checked.

## The CSV Files

Each file in `pipeline/data/` fills the table of the same name, and `pipeline/sql/01_schema.sql` explains every column.
