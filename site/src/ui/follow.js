import { ui } from "../app/state.js";
import { saveFollowed } from "../games/profile.js";
import { session } from "../games/state.js";
import { find, findAll } from "../lib/dom.js";
import { currentRoute } from "../lib/navigation.js";
import { page } from "../lib/page.js";

export const showFollowingCount = () => {
  find("#following-count").textContent = session.followed.size || "";
};

/** From any star or Follow button. */
const toggleFollow = (button, event) => {
  event.preventDefault();
  const slug = button.dataset.follow;
  const isFollowed = !session.followed.has(slug);
  if (isFollowed) session.followed.add(slug);
  else session.followed.delete(slug);
  saveFollowed();
  showFollowingCount();

  for (const other of findAll(`[data-follow="${slug}"]`)) {
    other.setAttribute("aria-pressed", isFollowed);
    if ("word" in other.dataset) find("span", other).textContent = isFollowed ? "Following" : "Follow";
  }
  if (ui.sidebar.followedOnly) page.refresh();
  if (currentRoute() === "following") {
    // In the table, the row that was clicked is about to disappear.
    page.redraw(button.closest(".standings-table") ? "" : `.draft-grid [data-follow="${slug}"]`);
  }
};

export const followClicks = { "[data-follow]": toggleFollow };
