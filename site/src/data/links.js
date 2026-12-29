// Addresses of outside pages.

export const secFilingsUrl = ({ ticker }) =>
  `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${ticker.replace(".", "-")}&type=&dateb=&owner=exclude&count=40`;

/** kind is "people" or "companies". */
export const linkedInUrl = (kind, words) =>
  `https://www.linkedin.com/search/results/${kind}/?keywords=${encodeURIComponent(words)}`;

/** Where to follow a team as things happen: [[name, what's there, address], ...] */
export const liveSources = (team) => {
  const { name, ticker } = team;
  const posts = encodeURIComponent(ticker ? `$${ticker}` : `"${name}"`);
  return [
    ...(ticker ? [["Stocktwits", "Trader Posts", `https://stocktwits.com/symbol/${ticker}`]] : []),
    ["X", "Newest Posts", `https://x.com/search?q=${posts}&f=live`],
    ["Google News", "Every Outlet", `https://news.google.com/search?q=${encodeURIComponent(`"${name}"`)}`],
    ...(ticker ? [["SEC", "Company Filings", secFilingsUrl(team)]] : []),
  ];
};

/** "https://www.careers.visa.com/jobs" is visa.com. Empty for anything that isn't an address. */
export const siteOf = (address) => {
  if (!URL.canParse(address)) return "";
  return new URL(address).hostname.split(".").slice(-2).join(".");
};

/** Stock-tip sites, social feeds, crypto promotion and copies of other outlets' stories. */
const WEAK_OUTLETS = new Set(
  `247wallst.com big4news.com bitcoin.com bsc.news coinpedia.org crypto.news cryptoslate.com finviz.com
  jbiznews.com kalkine.com kalkinemedia.com longbridge.com menafn.com mensjournal.com
  merchantcostconsulting.com metatrader.com newsbreak.com quartr.com seekingalpha.com stocktwits.com
  talkmarkets.com thestreet.com tipranks.com tokenpost.com tradingview.com trendandticker.com
  unusualwhales.com`.split(/\s+/),
);

export const isWeakOutlet = (address) => WEAK_OUTLETS.has(siteOf(address));

/** An address without the parts that vary, for telling whether two links are the same page. */
export const bareUrl = (address) => {
  if (!URL.canParse(address)) return "";
  const { protocol, hostname, pathname } = new URL(address);
  if (protocol !== "https:") return "";
  return (hostname.replace(/^www\./, "") + pathname.replace(/\/$/, "")).toLowerCase();
};

/** Services companies use to post their own jobs. */
export const HIRING_SYSTEMS =
  /(myworkdayjobs|greenhouse|lever|icims|eightfold|phenompeople|successfactors|oraclecloud|smartrecruiters|ashbyhq|taleo|avature|jobvite|workable)\./i;
