import { withApi } from "../http.js";
import { requireUser } from "../auth.js";

export default withApi({
  async GET(req) {
    const { email, name, role, locale } = req.adminUser ?? (await requireUser(req));
    return { email, name, role, locale };
  },
});
