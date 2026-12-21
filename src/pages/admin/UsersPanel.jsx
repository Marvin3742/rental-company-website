import { useCallback, useContext, useEffect, useState } from "react";
import { listUsers, createUser, patchUser, deleteUser } from "../../lib/admin";
import { AdminContext } from "./adminContext";

const BLANK = { name: "", email: "", role: "VIEWER", locale: "es", password: "" };
const ROLE_LABEL = { MASTER: "Master (full access)", VIEWER: "Read-only" };

/** Master-only: add admin accounts, set their role and language, reset passwords. */
export default function UsersPanel() {
  const { me } = useContext(AdminContext);
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listUsers().then(setUsers).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const set = (k) => (e) =>
    setForm((f) => {
      const next = { ...f, [k]: e.target.value };
      // Read-only accounts default to Spanish, masters to English.
      if (k === "role") next.locale = e.target.value === "VIEWER" ? "es" : "en";
      return next;
    });

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await createUser(form);
      setUsers((list) => [...list, created]);
      setForm(BLANK);
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const replace = (u) => setUsers((list) => list.map((x) => (x.id === u.id ? u : x)));
  const remove = (id) => setUsers((list) => list.filter((x) => x.id !== id));

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__title">Users</h2>
      <p className="admin-muted">
        Masters can do everything. Read-only accounts can only look at Bookings, Leads, Finances and Inventory, and
        the server refuses any change they try. Each person signs in with their own email and password.
      </p>
      {error && <p className="admin-error">{error}</p>}

      <form className="admin-additem" onSubmit={add} autoComplete="off">
        <h3 className="admin-additem__title">Add an account</h3>
        <div className="admin-additem__grid">
          <label>
            Name
            <input value={form.name} onChange={set("name")} required />
          </label>
          <label>
            Email
            <input type="email" value={form.email} onChange={set("email")} required autoComplete="off" />
          </label>
          <label>
            Access
            <select value={form.role} onChange={set("role")}>
              <option value="VIEWER">{ROLE_LABEL.VIEWER}</option>
              <option value="MASTER">{ROLE_LABEL.MASTER}</option>
            </select>
          </label>
          <label>
            Language
            <select value={form.locale} onChange={set("locale")}>
              <option value="es">Español</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            Starting password (10+ characters)
            <input
              type="password"
              value={form.password}
              onChange={set("password")}
              minLength={10}
              required
              autoComplete="new-password"
            />
          </label>
        </div>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>
          {busy ? "Adding…" : "Add account"}
        </button>
      </form>

      {users === null && !error && <p className="admin-muted">Loading…</p>}
      {users && (
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Access</th>
                <th>Language</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <UserRow key={u.id} user={u} isMe={u.email === me.email} onChange={replace} onRemoved={remove} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function UserRow({ user: u, isMe, onChange, onRemoved }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [password, setPassword] = useState("");

  const patch = async (body) => {
    setBusy(true);
    setErr(null);
    try {
      onChange(await patchUser({ id: u.id, ...body }));
      return true;
    } catch (e) {
      setErr(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (await patch({ password })) {
      setPassword("");
      setResetting(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Delete ${u.name || u.email}'s account? They won't be able to sign in.`)) return;
    setBusy(true);
    setErr(null);
    try {
      await deleteUser(u.id);
      onRemoved(u.id);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <tr>
      <td>
        {u.name || "—"}
        {isMe && <span className="admin-chip admin-leads__repeat">you</span>}
      </td>
      <td>{u.email}</td>
      <td>
        <select value={u.role} disabled={busy || isMe} onChange={(e) => patch({ role: e.target.value })}>
          <option value="MASTER">{ROLE_LABEL.MASTER}</option>
          <option value="VIEWER">{ROLE_LABEL.VIEWER}</option>
        </select>
      </td>
      <td>
        <select value={u.locale} disabled={busy} onChange={(e) => patch({ locale: e.target.value })}>
          <option value="es">Español</option>
          <option value="en">English</option>
        </select>
      </td>
      <td>
        {u.active ? <span className="admin-chip">Active</span> : <span className="admin-chip admin-chip--warn">Disabled</span>}
      </td>
      <td>
        {resetting ? (
          <form className="admin-inline" onSubmit={savePassword}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={10}
              required
              placeholder="New password"
              autoComplete="new-password"
            />
            <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>
              Save
            </button>
            <button type="button" className="admin-btn admin-btn--ghost" onClick={() => setResetting(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <div className="admin-row-actions">
            <button type="button" className="admin-btn" disabled={busy} onClick={() => setResetting(true)}>
              Set password
            </button>
            {!isMe && (
              <button type="button" className="admin-btn" disabled={busy} onClick={() => patch({ active: !u.active })}>
                {u.active ? "Disable" : "Enable"}
              </button>
            )}
            {!isMe && (
              <button type="button" className="admin-btn admin-btn--danger" disabled={busy} onClick={remove}>
                Delete
              </button>
            )}
          </div>
        )}
        {err && <div className="admin-error">{err}</div>}
      </td>
    </tr>
  );
}
