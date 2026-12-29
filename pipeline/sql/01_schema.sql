-- One table per kind of thing. pipeline.py starts from an empty database every time.

CREATE TABLE conferences (
    conference_id TEXT PRIMARY KEY,
    name          TEXT NOT NULL UNIQUE,
    division      TEXT NOT NULL
);

CREATE TABLE teams (
    team_id        TEXT PRIMARY KEY,
    name           TEXT NOT NULL,
    ticker         TEXT UNIQUE,                 -- NULL for private firms
    conference_id  TEXT NOT NULL REFERENCES conferences,
    headquarters   TEXT,
    revenue_source TEXT
);

CREATE TABLE revenue (
    team_id      TEXT NOT NULL REFERENCES teams,
    quarter_end  TEXT NOT NULL CHECK (quarter_end = date(quarter_end)),
    revenue_musd REAL NOT NULL,                 -- millions of U.S. dollars
    profit_musd  REAL,                          -- only where it has been collected
    PRIMARY KEY (team_id, quarter_end)
);

-- Purchases big enough to add two points or more to a team's growth.
CREATE TABLE deals (
    team_id    TEXT NOT NULL REFERENCES teams,
    bought     TEXT NOT NULL,
    closed     TEXT NOT NULL CHECK (closed = date(closed)),  -- the 1st when only the month is known
    source_url TEXT NOT NULL,
    PRIMARY KEY (team_id, bought)
);

-- Growth without a deal, a one-time item or investment swings, for the quarters where it differs.
CREATE TABLE counted_growth (
    team_id        TEXT NOT NULL REFERENCES teams,
    quarter_end    TEXT NOT NULL,
    kind           TEXT NOT NULL CHECK (kind IN ('deal', 'one-time', 'investment')),
    left_out       TEXT NOT NULL,
    growth_percent REAL NOT NULL,
    basis          TEXT NOT NULL CHECK (basis IN ('company', 'calculated')),  -- published, or worked out from the filing
    moved_quarter  INTEGER NOT NULL CHECK (moved_quarter IN (0, 1)),          -- 1 = it also distorts the last-quarter comparison
    source_url     TEXT NOT NULL,
    PRIMARY KEY (team_id, quarter_end)
);

-- Firms whose reported revenue includes gains and losses on their own funds, so it says little about growth.
-- They stay level with their conference until their growth in fees is in counted_growth.
CREATE TABLE investment_revenue (
    team_id    TEXT PRIMARY KEY REFERENCES teams,
    source_url TEXT NOT NULL
);

-- What each industry's analysts look at, and which direction is better.
CREATE TABLE metric_definitions (
    metric        TEXT PRIMARY KEY,
    conference_id TEXT NOT NULL REFERENCES conferences,
    label         TEXT NOT NULL,
    better        TEXT NOT NULL CHECK (better IN ('higher', 'lower', 'none')),
    display_order INTEGER NOT NULL
);

CREATE TABLE industry_metrics (
    team_id     TEXT NOT NULL REFERENCES teams,
    quarter_end TEXT NOT NULL,
    metric      TEXT NOT NULL REFERENCES metric_definitions,
    reported    REAL NOT NULL,                  -- percent
    adjusted    REAL,                           -- NULL when the company published none
    source_url  TEXT NOT NULL,
    PRIMARY KEY (team_id, quarter_end, metric)
);

-- Confirmed earnings dates. The time is NULL when the company hasn't given one.
CREATE TABLE report_schedule (
    team_id        TEXT NOT NULL REFERENCES teams,
    report_date    TEXT NOT NULL CHECK (report_date = date(report_date)),
    report_time_et TEXT,
    source_url     TEXT NOT NULL,
    PRIMARY KEY (team_id, report_date)
);

-- Big revenue jumps a person has looked at and confirmed, with the reason.
CREATE TABLE reviewed_outliers (
    team_id     TEXT NOT NULL REFERENCES teams,
    quarter_end TEXT NOT NULL,
    reason      TEXT NOT NULL,
    PRIMARY KEY (team_id, quarter_end)
);
