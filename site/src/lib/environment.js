/** True on the public website, which has no shared database, accounts or price connection. */
export const isPublicSite = !window.hostServices?.use;
