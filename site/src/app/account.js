import { profileStore, watchAccount } from "../accounts/service.js";
import {
  cleanName,
  closeAccount,
  createProfile,
  openAccount,
  receiveCloudProfile,
  sendProfileIfNewer,
} from "../games/profile.js";
import { session } from "../games/state.js";
import { page } from "../lib/page.js";
import { reportProblem } from "../lib/report.js";
import { openClubDialog } from "../pages/play/club-dialog.js";

// What happens on the page when someone signs in or out on the public site.
const nameOf = ({ email = "", user_metadata: details = {} }) =>
  cleanName(details.full_name || details.name || email.split("@")[0]) || "Member";

const enter = async (user) => {
  const store = profileStore(user.id);
  const saved = await store.read();
  openAccount(user, store);
  if (!saved) {
    createProfile(nameOf(user));
    page.refresh();
    openClubDialog("edit");
    return;
  }
  if (!receiveCloudProfile(saved)) sendProfileIfNewer(saved.at);
  page.profileChanged();
  page.refresh();
};

const accountChanged = async (event, user) => {
  if (event === "SIGNED_OUT") {
    if (!session.account) return; // logging out here has already tidied up
    closeAccount();
    page.refresh();
    return;
  }
  if (event === "PASSWORD_RECOVERY") openClubDialog("newPassword");
  if (!user || session.userId === user.id) return;
  session.userId = user.id; // two events can arrive for one sign-in
  try {
    await enter(user);
  } catch (error) {
    session.userId = "";
    reportProblem("could not open the account", error);
    page.notify("Couldn’t load your account. Refresh to try again.", "bad");
  }
};

export const startAccounts = () => {
  watchAccount(accountChanged);
  if (/[?&]error=/.test(location.search)) {
    history.replaceState(null, "", location.pathname + location.hash);
    page.notify("Sign-in was not completed", "bad");
  }
};
