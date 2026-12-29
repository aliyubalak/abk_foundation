import { useState, useRef, useEffect, type FormEvent } from "react";
import {
  UserPlus,
  UsersRound,
  Copy,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  LogOut,
  X,
  MapPin,
  Search,
  LockKeyhole,
} from "lucide-react";
import { areas, type Account, type Identity } from "../model";

type Issued = { username: string; password: string; expires: number };
type Action = "create" | "edit" | "suspend" | "enable" | "reset" | "delete";
type Dialog = { action: Action; account?: Account };
export async function request(path: string, data: unknown) {
  const res = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-ABK-Edit": "1" },
    body: JSON.stringify(data),
  });
  const reply = await res.json().catch(() => ({
    message: "Unable to reach the server. Please try again.",
  }));
  if (!res.ok || reply.message)
    throw Error(reply.message || "Unable to complete the request.");
  return reply;
}
function Secret({
  name,
  label,
  existing = false,
}: {
  name: string;
  label: string;
  existing?: boolean;
}) {
  const [visible, set] = useState(false);
  return (
    <label>
      {label}
      <span className="secretBox">
        <input
          type={visible ? "text" : "password"}
          required
          name={name}
          autoComplete={existing ? "current-password" : "new-password"}
          maxLength={256}
          minLength={existing ? 1 : 15}
        />
        <button
          type="button"
          className="reveal"
          aria-label={(visible ? "Hide " : "Show ") + label}
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </span>
    </label>
  );
}
function Username() {
  return (
    <label>
      Username
      <input
        name="username"
        required
        minLength={3}
        maxLength={40}
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect="off"
        spellCheck={false}
        pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,39}"
        title="Use 3–40 letters, numbers, full stops, underscores or hyphens. Start with a letter or number."
      />
    </label>
  );
}
function Pop({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="editor accountPop"
      ref={ref}
      aria-labelledby="pop-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="editHead">
        <h3 id="pop-title">{title}</h3>
        <button type="button" onClick={close} aria-label="Close">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
async function signOut() {
  try {
    await request("logout", {});
    location.replace("/portal");
  } catch {
    alert("Could not sign out. Check your connection and try again.");
  }
}
export function SignIn({
  mode,
  close,
}: {
  mode: "setup" | "login" | "temporary" | "password";
  close?: () => void;
}) {
  const [error, fail] = useState(""),
    [busy, set] = useState(false);
  const login = mode === "login",
    setup = mode === "setup";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!login && data.password !== data.confirm) {
      fail("The two new passwords do not match.");
      return;
    }
    set(true);
    fail("");
    try {
      await request(login || setup ? mode : "password", {
        username: data.username,
        name: data.name,
        code: data.code,
        password: data.password,
        current: data.current,
      });
      location.replace("/portal");
    } catch (e) {
      fail((e as Error).message);
      set(false);
    }
  }
  const form = (
    <form method="post" className="signForm" onSubmit={submit}>
      {setup && (
        <>
          <p>
            Use the one-time code from the private setup file on your server.
          </p>
          <label>
            Setup code
            <input
              required
              name="code"
              autoComplete="one-time-code"
              type="password"
            />
          </label>
          <label>
            Administrator name
            <input name="name" required maxLength={90} />
          </label>
        </>
      )}
      {mode === "temporary" && (
        <p>
          Choose your own password to activate your account. Your temporary
          password will stop working.
        </p>
      )}
      {(login || setup) && <Username />}
      {mode === "password" && (
        <Secret name="current" label="Current password" existing />
      )}
      <Secret
        name="password"
        label={login ? "Password" : "New password"}
        existing={login}
      />
      {!login && (
        <>
          <small>
            Use 15 or more characters. A phrase of several unrelated words is
            easier to remember.
          </small>
          <Secret name="confirm" label="Confirm new password" />
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button disabled={busy} className="btn" type="submit">
        {busy
          ? "Please wait…"
          : login
            ? "Sign in"
            : setup
              ? "Set up administrator"
              : "Save password"}
      </button>
      {login && (
        <details>
          <summary>Forgot your password?</summary>
          <p>
            Ask the ABK administrator for a new temporary password.
            Administrators can recover access from the server using the included
            recovery instructions.
          </p>
        </details>
      )}
      {mode === "temporary" && (
        <button type="button" className="inline" onClick={signOut}>
          Sign out
        </button>
      )}
    </form>
  );
  if (close)
    return (
      <Pop title="Change password" close={close}>
        {form}
      </Pop>
    );
  return (
    <section className="signin tint">
      <div className="authShell">
        <div className="authArt">
          <div>
            <ShieldCheck size={33} />
            <strong>ABK Foundation</strong>
            <span>JAMB UTME Tutorial Programme</span>
            <span>
              <MapPin size={16} />
              Zamfara State, Nigeria
            </span>
          </div>
        </div>
        <div className="authInfo">
          <h1>
            {setup
              ? "Administrator setup"
              : login
                ? "Staff sign-in"
                : "Set your password"}
          </h1>
          {login && <p>Enter the ABK username and password issued to you.</p>}
          {form}
        </div>
      </div>
    </section>
  );
}
export type AdminTab = "content" | "accounts" | "support";
export function StaffBar({
  user,
  showing,
  switchTab,
}: {
  user: Identity;
  showing: AdminTab;
  switchTab: (b: AdminTab) => void;
}) {
  const [change, open] = useState(false);
  return (
    <>
      <div className="headrow staffTitle">
        <div>
          <h1>
            {user.admin
              ? "Administrator portal"
              : user.scope + " coordinator portal"}
          </h1>
          <p>
            Signed in as <b>{user.name}</b> (@{user.username})
          </p>
        </div>
        <div className="rowBtns">
          <button onClick={() => open(true)}>
            <KeyRound size={17} />
            Change password
          </button>
          <button onClick={signOut}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </div>
      {user.admin && (
        <div className="tabs staffTabs">
          <button
            aria-pressed={showing === "content"}
            onClick={() => switchTab("content")}
          >
            Website content
          </button>
          <button
            aria-pressed={showing === "support"}
            onClick={() => switchTab("support")}
          >
            Programmes &amp; impact
          </button>
          <button
            aria-pressed={showing === "accounts"}
            onClick={() => switchTab("accounts")}
          >
            Coordinator accounts
          </button>
        </div>
      )}
      {change && <SignIn mode="password" close={() => open(false)} />}
    </>
  );
}
function stamp(time: number) {
  return (
    new Date(time).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Lagos",
    }) + " WAT"
  );
}
const names = {
  create: "Create account",
  suspend: "Suspend account",
  enable: "Reactivate account",
  reset: "Reset password",
  delete: "Delete account",
  edit: "Edit account",
};
export function Accounts({
  accounts,
  update,
  initialLGA,
}: {
  accounts: Account[];
  update: (v: Account[]) => void;
  initialLGA: string;
}) {
  const [view, set] = useState<Dialog | null>(null),
    [issued, show] = useState<Issued | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [copied, copy] = useState(""),
    [query, find] = useState(""),
    [lga, choose] = useState(initialLGA),
    [note, say] = useState("");
  const list = accounts.filter(
    (a) =>
      (!lga || lga === a.scope) &&
      [a.username, a.name, a.scope]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  async function refreshAccounts() {
    if (busy) return;
    wait(true);
    try {
      const result = await request("accounts", { action: "list" });
      update(result.accounts);
      say("Account list refreshed.");
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const current = view?.account;
  const title = view ? names[view.action] : "";
  const editing = view?.action === "edit" || view?.action === "create";
  function close() {
    if (!busy) {
      set(null);
      show(null);
      fail("");
      copy("");
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (!view || busy) return;
    fail("");
    wait(true);
    say("");
    try {
      const { accounts: rows, issued: secret } = await request("accounts", {
        ...values,
        action: view.action,
        id: current?.id,
        version: current?.version,
      });
      update(rows);
      set(null);
      show(secret);
      if (editing) {
        find("");
        if (lga) choose(String(values.scope));
      }
      say(
        view.action === "create"
          ? "Coordinator account created."
          : view.action === "delete"
            ? "Account deleted."
            : "Account updated.",
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function options() {
    return [...areas].sort().map((s) => (
      <option key={s} value={s}>
        {s}
      </option>
    ));
  }
  return (
    <section className="panel accountPanel">
      <div className="headrow">
        <h2>Coordinator accounts</h2>
        <button
          className="btn"
          disabled={busy}
          onClick={() => set({ action: "create" })}
        >
          <UserPlus size={18} />
          Create account
        </button>
      </div>
      <p>
        Give each coordinator a personal username and one LGA. They can manage
        all centres in that LGA. Add public profiles separately under Website
        content.
      </p>
      <div className="filters">
        <label className="search">
          <Search size={19} />
          <input
            aria-label="Search accounts"
            type="search"
            value={query}
            onChange={(e) => find(e.target.value)}
            placeholder="Find a name or username"
          />
        </label>
        <select
          aria-label="Filter accounts by LGA"
          value={lga}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All LGAs</option>
          {options()}
        </select>
        <button
          className="btn outline"
          type="button"
          disabled={busy}
          onClick={refreshAccounts}
        >
          Refresh list
        </button>
      </div>
      {note && (
        <p role="status" className="alert">
          {note}
        </p>
      )}
      {!list.length && (
        <div className="empty">
          <UsersRound size={32} />
          <h3>
            {accounts.length
              ? "No matching accounts"
              : "No coordinator accounts yet"}
          </h3>
          <p>
            {accounts.length
              ? "Change the filters to see other coordinators."
              : "Choose Create account to set up your first coordinator."}
          </p>
        </div>
      )}
      {list.map((a) => {
        const status = !a.active
          ? "Suspended"
          : a.expiry
            ? a.expiry < Date.now()
              ? "Password expired"
              : "Awaiting first sign-in"
            : "Active";
        return (
          <article key={a.id} className="accountRow">
            <div className="headrow">
              <h3>{a.name}</h3>
              <span
                className={"status" + (status === "Active" ? " active" : "")}
              >
                {status}
              </span>
            </div>
            <p>
              <b>@{a.username}</b> · {a.scope} LGA
            </p>
            <p>{a.last ? "Last sign-in " + stamp(a.last) : "No sign-in yet"}</p>
            <div className="rowBtns">
              {(
                [
                  "edit",
                  "reset",
                  a.active ? "suspend" : "enable",
                  "delete",
                ] as Action[]
              ).map((action) => (
                <button
                  key={action}
                  className={action === "delete" ? "danger" : ""}
                  disabled={busy}
                  onClick={() => set({ action, account: a })}
                >
                  {names[action]}
                </button>
              ))}
            </div>
          </article>
        );
      })}
      {view && (
        <Pop title={title} close={close}>
          <form method="post" className="signForm" onSubmit={submit}>
            {current && (
              <p>
                <b>{current.name}</b> · @{current.username} · {current.scope}{" "}
                LGA
              </p>
            )}
            {editing ? (
              <>
                <label>
                  Full name
                  <input
                    required
                    maxLength={90}
                    name="name"
                    defaultValue={current?.name}
                  />
                </label>
                {!current && <Username />}
                <label>
                  Assigned LGA
                  <select
                    name="scope"
                    required
                    defaultValue={current?.scope || lga}
                  >
                    <option value="" disabled>
                      Choose an LGA
                    </option>
                    {options()}
                  </select>
                </label>
                <p>
                  {current
                    ? "Saving ends current sessions. The username stays the same."
                    : "You’ll see a temporary password once. Share it privately. It expires after 24 hours."}
                </p>
              </>
            ) : (
              <p>
                {view.action === "reset"
                  ? "This closes all sessions and replaces the password with a new temporary one. Suspended accounts stay suspended."
                  : view.action === "delete"
                    ? "This permanently removes this sign-in. Centre records, posts and public profiles stay in place."
                    : view.action === "suspend"
                      ? "Sign out this coordinator and block access until you reactivate their account?"
                      : "Allow this coordinator to sign in again? If their temporary password has expired, reset it as well."}
              </p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn" type="submit" disabled={busy}>
              {busy ? "Saving…" : title}
            </button>
          </form>
        </Pop>
      )}
      {issued && (
        <Pop title="Temporary sign-in details" close={close}>
          <div className="signForm">
            <p>
              Copy these details now. The password will not be shown again.
              Share it privately with the coordinator, who must choose a
              personal password at first sign-in.
            </p>
            <label>
              Username
              <input readOnly value={issued.username} />
            </label>
            <label>
              Temporary password
              <input
                readOnly
                value={issued.password}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <p>Expires {stamp(issued.expires)}</p>
            <button
              type="button"
              className="btn outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    "ABK Foundation\n" +
                      (location.protocol === "https:"
                        ? location.origin + "/portal\n"
                        : "") +
                      "Username " +
                      issued.username +
                      "\nTemporary password " +
                      issued.password +
                      "\nExpires " +
                      stamp(issued.expires),
                  );
                  copy("Copied");
                } catch {
                  copy("Select the password and copy it manually");
                }
              }}
            >
              <Copy size={16} />
              {copied || "Copy details"}
            </button>
            <button className="btn" onClick={close}>
              Done
            </button>
          </div>
        </Pop>
      )}
    </section>
  );
}
