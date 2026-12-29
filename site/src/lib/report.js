// The one place failures go. The page keeps working when something optional
// fails, such as saving to a full disk, but the reason is never swallowed.
export const reportProblem = (what, error) => {
  console.warn(`Finance League: ${what}`, error ?? "");
};
