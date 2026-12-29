// Job titles: how they are worded, and which seat each one is.

const SMALL_WORDS = /^(and|of|the|in|to|for|at|an|by|with|until)$/;

// Headlines say "finance chief", filings say "chief financial officer". Lineups use the second.
const FULL_TITLES = [
  [/\bchief executive officer\b/gi, "chief executive"], // so the last rule doesn't add "officer" twice
  [/\bfinance and operations chief\b/gi, "chief financial and operating officer"],
  [/\bfinance and administrative chief\b/gi, "chief financial and administrative officer"],
  [/\b(product|strategy) and (strategy|transformation) chief\b/gi, "chief $1 and $2 officer"],
  [/\bfinance chief\b/gi, "chief financial officer"],
  [/\boperations chief\b/gi, "chief operating officer"],
  [/\b(product|revenue|growth|marketing|risk|brokerage|accounting) chief\b/gi, "chief $1 officer"],
  [/\bhead of people\b/gi, "head of human resources"],
  [/\b(overseeing|in charge of) people\b/gi, "$1 human resources"],
  [/\bhead of legal\b/gi, "general counsel"],
  [/\bchief executive\b/gi, "chief executive officer"],
];

const capitalizeParts = (word) => word.replace(/(^|-)[a-z]/g, (start) => start.toUpperCase());

export const titleCaseRole = (role) =>
  FULL_TITLES.reduce((text, [pattern, title]) => text.replace(pattern, title), String(role || ""))
    .split(" ")
    .map((word, index) => (index && SMALL_WORDS.test(word) ? word : capitalizeParts(word)))
    .join(" ");

// Unit heads get the word people in that business use for it. Everyone in the C-suite gets the usual letters.
const UNIT_CODES = [
  [/deputy/, "DEPUTY"],
  [/^chief of staff/, "COS"],
  [/commercial and investment bank/, "CIB"],
  [/restructuring/, "RX"],
  [/card/, "CARDS"],
  [/nyse/, "NYSE"],
  [/capital access/, "CAP"],
  [/derivatives/, "OPTIONS"],
  [/athene/, "ATHENE"],
  [/pgim/, "PGIM"],
  [/s&p global ratings|moody’s ratings/, "RATINGS"],
  [/indices/, "INDEXES"],
  [/moody’s analytics/, "DATA"],
  [/scores/, "SCORES"],
  [/software/, "SOFTWARE"],
  [/workforce/, "PAYROLL"],
  [/quality/, "QUALITY"],
  [/^global head of audit/, "AUDIT"],
  [/^global head of tax/, "TAX"],
  [/of advisory$/, "ADVISORY"],
  [/transformation$/, "CHANGE"],
  [/client service|client business|investment managers/, "CLIENTS"],
  [/growth and innovation/, "GROWTH"],
  [/business enablement/, "OPS"],
  [/^managing partner/, "MP"],
  [/bond and specialty/, "SURETY"],
  [/personal lines|personal insurance/, "PL"],
  [/commercial lines|business insurance/, "CL"],
  [/property and liability|general insurance|vice chairman, insurance/, "P&C"],
  [/workplace/, "401(k)"],
  [/checkout/, "CHECKOUT"],
  [/fixed income/, "FICC"],
  [/equities and advisory|investment banking/, "IB"],
  [/systematic equities/, "QUANT"],
  [/equities/, "EQUITIES"],
  [/private equity/, "PE"],
  [/credit$/, "CREDIT"],
  [/infrastructure/, "INFRA"],
  [/real estate/, "RE"],
  [/advice/, "ADVICE"],
  [/wealth|private client/, "WEALTH"],
  [/asset management/, "AM"],
  [/consumer bank|retail bank/, "RETAIL"],
  [/wholesale/, "CORP"],
  [/^head of banking|, banking/, "BANKS"],
  [/financial solutions/, "BANKS"],
  [/consumer products/, "RETAIL"],
  [/consumer services/, "CONSUMER"],
  [/commercial services/, "BUSINESS"],
  [/crypto/, "CRYPTO"],
  [/technology solutions/, "TECH"],
  [/state street alpha/, "ALPHA"],
  [/institutional funds/, "FUNDS"],
  [/markets$/, "MARKETS"],
  [/^head of investments|co-head of investments/, "INVEST"],
  [/distribution/, "SALES"],
  [/international$/, "GLOBAL"],
  [/capital and enterprise/, "CAPITAL"],
  [/americas/, "AMERICAS"],
  [/asia/, "ASIA"],
  [/u\.k\./, "U.K."],
  [/u\.s\. (chief|chair|senior|bus|inf)|u\.s\. businesses|, u\.s\./, "U.S."],
  [/executive committee member/, "EXCOM"],
  [/^management committee/, "MANCO"],
  [/business lead/, "BUSINESS"],
  [/ecosystem lead/, "PRODUCT"],
];

const SUITE_CODES = [
  [/finance (chief|director|and)|cfo|chief financial/, "CFO"],
  [/head of talent|recruit/, "TALENT"],
  [/people|human res/, "CHRO"],
  [/(operations|operating) chief|chief operating/, "COO"],
  [/accounting/, "CAO"],
  [/artificial/, "CAIO"],
  [/chief (investment|information)|investment officer/, "CIO"],
  [
    /head of (operations and )?technolog|chief technolog|head of product and tech|president, technology/,
    "CTO",
  ],
  [/administrative/, "CAO"],
  [/strategy/, "CSO"],
  [/product/, "CPO"],
  [/revenue/, "CRO"],
  [/commercial officer/, "CCO"],
  [/business officer/, "CBO"],
  [/services officer/, "CSO"],
  [/growth/, "CGO"],
  [/marketing/, "CMO"],
  [/risk/, "CRO"],
  [/counsel|legal/, "CLO"],
  [/platform and operations|head of operations/, "COO"],
  [/brokerage/, "BROKERS"],
  [/executive vice president/, "EVP"],
  [/chairman|chair\b/, "CHAIR"],
  [/president/, "PRES"],
  [/co-founder|founder/, "FOUNDER"],
];

/** True for "founder and chief executive", not for "chief executive of asset management". */
const isChiefExecutive = (role) => {
  const plain = role
    .replaceAll("co-chief", "chief")
    .replace(/\b(co-founder|founder|chairman|chairwoman|chair|president|global|and)\b|,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /^chief executive( until .*)?$/.test(plain) || plain.startsWith("block head");
};

const codeFrom = (codes, role) => codes.find(([pattern]) => pattern.test(role))?.[1];

export const roleCode = (role) => {
  const plain = String(role || "").toLowerCase();
  if (isChiefExecutive(plain)) return "CEO";
  if (plain.startsWith("operations chief")) return "COO";
  const isSuite = /finance chief|operations chief|head of people/.test(plain) && !plain.includes("pitchbook");
  if (isSuite) return codeFrom(SUITE_CODES, plain);
  return codeFrom(UNIT_CODES, plain) || codeFrom(SUITE_CODES, plain) || "LEAD";
};
