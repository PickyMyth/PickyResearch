import { AISettings, SummaryButton, Summaries } from "./ai";
import {ProblemCases} from "./problem-cases";
import {newProblem,recurring,sourceIds,type ProblemCase} from "./problems-model";
import {validateProblem} from "../worker/problems";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Plus,
  Database,
  ListChecks,
  Lightbulb,
  Settings,
  Search,
  ArrowUp,
  ArrowDown,
  Trash2,
  Edit3,
  Copy,
  Download,
  RefreshCw,
  LogOut,
  Sun,
  Moon,
  WifiOff,
  Check,
  ChevronRight,
  ArrowLeft,
  Building2,
  Menu,
  X,
  FileText,
  Layers,
  Upload,
  ShieldCheck,
  MapPin,
  CalendarDays,
  UserRound,
  ChevronDown,
} from "lucide-react";
import {
  type Data,
  type RecordData,
  type IdeaData,
  type Point,
  type Kind,
  kinds,
  statuses,
  uid,
  newRecord,
  newIdea,
  recordText,
} from "./model";
import { api, ApiError } from "./api";
import {
  listDrafts,
  putDraft,
  delDraft,
  clearDrafts,
  type Draft,
} from "./storage";
import {
  download,
  researchText,
  ideaText,
  recordsCSV,
  pointsCSV,
  ideasCSV,
  backup,
} from "./export";
import "./style.css";
import { validateRecord, validateIdea } from "../worker/validation";

type User = { username: string; name: string };
type Tab =
  | "Overview"
  | "Add Record"
  | "Research Database"
  | "Problems"
  | "Recurring Problems"
  | "Summaries"
  | "Brainstorming"
  | "Settings";
const tabs = [
 ["Overview", LayoutDashboard],
 ["Problems", ListChecks],
 ["Recurring Problems", Layers],
 ["Add Record", Plus],
 ["Research Database", Database],
 ["Brainstorming", Lightbulb],
 ["Summaries", FileText],
 ["Settings", Settings],
] as const;
const empty: Data = { records: [], ideas: [], problems: [] };
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));
const date = (v: string) =>
  v
    ? new Date(v).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
function Button({
  children,
  onClick,
  primary = false,
  disabled = false,
  type = "button",
  danger = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  primary?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  danger?: boolean;
}) {
  return (
    <button
      type={type}
      className={
        "btn " + (primary ? "primary " : "") + (danger ? "danger" : "")
      }
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
function IconButton({
  label,
  children,
  onClick,
  disabled = false,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function Field({
  label,
  value,
  onChange,
  placeholder = "",
  type = "text",
  area = false,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  area?: boolean;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span>
        {label}
        {required && <span className="req"> *</span>}
      </span>
      {area ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
        />
      )}
    </label>
  );
}
function Select({
  label,
  value,
  onChange,
  options,
  all,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  all?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="">{all}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
function Empty({
  icon: Icon = FileText,
  title,
  description,
  action,
}: {
  icon?: typeof FileText;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={23} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
function ExportMenu({
  records,
  ideas,
  mode = "records",
  notify,
}: {
  records: RecordData[];
  ideas?: IdeaData[];
  mode?: "records" | "points" | "ideas" | "all";
  notify: (s: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const points = records.flatMap((r) =>
    r.points
      .filter((p) => p.kind === "Problem")
      .map((p) => ({ business: r.name, recordId: r.id, ...p })),
  );
  const text =
    mode === "points"
      ? points
          .map(
            (p) =>
              p.business +
              " — " +
              p.text +
              " [" +
              p.source +
              "]" +
              (p.tags.length ? " #" + p.tags.join(" #") : ""),
          )
          .join("\n")
      : mode === "ideas"
        ? ideaText(ideas || [])
        : researchText(records) +
          (mode === "all" ? "\n\n" + ideaText(ideas || []) : "");
  const count =
    mode === "points"
      ? points.length
      : mode === "ideas"
        ? (ideas || []).length
        : records.length + (mode === "all" ? (ideas || []).length : 0);
  const act = async (k: string) => {
    setOpen(false);
    try {
      if (k === "Copy") await navigator.clipboard.writeText(text);
      else if (k === "Text") download("fieldwork-" + mode + ".txt", text);
      else if (k === "JSON")
        download(
          "fieldwork-" + mode + ".json",
          mode === "points"
            ? JSON.stringify(points, null, 2)
            : backup({
                records: mode === "ideas" ? [] : records,
                ideas: mode === "records" ? [] : ideas || [],
              }),
          "application/json",
        );
      else {
        if (mode === "all") {
          download("fieldwork-records.csv", recordsCSV(records), "text/csv");
          download(
            "fieldwork-brainstorming.csv",
            ideasCSV(ideas || []),
            "text/csv",
          );
        } else
          download(
            "fieldwork-" + mode + ".csv",
            mode === "points"
              ? pointsCSV(
                  records.map((r) => ({
                    ...r,
                    points: r.points.filter((p) => p.kind === "Problem"),
                  })),
                )
              : mode === "ideas"
                ? ideasCSV(ideas || [])
                : recordsCSV(records),
            "text/csv",
          );
      }
      notify(k === "Copy" ? "Copied to clipboard." : "Export prepared.");
    } catch (e) {
      notify(err(e));
    }
  };
  return (
    <div className="export-wrap">
      <Button disabled={!count} onClick={() => setOpen(!open)}>
        <Download size={15} /> Export <ChevronDown size={14} />
      </Button>
      {open && (
        <>
          <button
            className="dismiss"
            aria-label="Close export menu"
            onClick={() => setOpen(false)}
          />
          <div className="dropdown">
            {["CSV", "JSON", "Text", "Copy"].map((k) => (
              <button key={k} onClick={() => void act(k)}>
                {k === "Copy"
                  ? "Copy to clipboard"
                  : k === "Text"
                    ? "Plain text"
                    : k}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
function App() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [loginError, setLoginError] = useState(""),
    [data, setData] = useState<Data>(empty),
    [dataReady, setDataReady] = useState(false),
    [researchers, setResearchers] = useState<string[]>([]),
    [online, setOnline] = useState(navigator.onLine),
    [tab, setTab] = useState<Tab>("Overview"),
    [notice, setNotice] = useState(""),
    [message, setMessage] = useState(""),
    [drafts, setDrafts] = useState<Draft[]>([]),
    [editing, setEditing] = useState<RecordData | null>(null),
    [view, setView] = useState<RecordData | null>(null),
    [idea, setIdea] = useState<IdeaData | null>(null),
    [compare, setCompare] = useState<RecordData[] | null>(null),
    [sidebar, setSidebar] = useState(false),
    [theme, setTheme] = useState(
      localStorage.getItem("fieldwork-theme") || "light",
    ),
    [busy, setBusy] = useState(false), [caseSeed,setCaseSeed]=useState<ProblemCase|null>(null);
  const refreshSequence=useRef(0);
  const syncLock = useRef(false),
    draftRefresh = async (u: User) => {
      try {
        setDrafts(await listDrafts(u.username));
      } catch {
        setMessage(
          "Local draft storage is unavailable. Keep this page open until you can save.",
        );
      }
    };
  const refresh = async () => {
    const seq=++refreshSequence.current;
    try {
      const next=await api<Data>("data");
      if(seq!==refreshSequence.current)return;
      setData(next);
      setDataReady(true);
      setMessage("");
    } catch (e) {
      if(seq!==refreshSequence.current)return;
      setMessage(err(e));
      if (e instanceof ApiError && e.status === 401) {
        setUser(null);
        setData(empty);
        setDataReady(false);
        setEditing(null);
        setView(null);
        setIdea(null);
        setCompare(null);
        setDrafts([]);
      }
      throw e;
    }
  };
  const session = async () => {
    try {
      const s = await api<{ user: User; researchers: string[] }>("session");
      setUser(s.user);
      setResearchers(s.researchers);
      await draftRefresh(s.user);
      await refresh();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) setLoginError(err(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void session();
    const up = () => setOnline(true),
      down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("fieldwork-theme", theme);
  }, [theme]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);
  const sync = async (u: User) => {
    if (syncLock.current || !navigator.onLine) return;
    syncLock.current = true;
    try {
      let saved = 0;
      for (const d of await listDrafts(u.username)) {
        if (!d.queued) continue;
        try {
          await api("records/" + d.record.id, "PUT", d.record);
          await delDraft(u.username, d.record.id);
          saved++;
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) {
            await putDraft(u.username, d.record, false);
            setMessage(
              "A queued record has a conflict. Open its preserved draft to review.",
            );
            continue;
          }
          if (e instanceof ApiError && e.status === 400) {
            await putDraft(u.username, d.record, false);
            setMessage(err(e));
            continue;
          }
          setMessage(
            e instanceof ApiError && e.status === 401
              ? "Session expired. Refresh and sign in again to sync your drafts."
              : "Could not sync a queued record: " + err(e),
          );
          break;
        }
      }
      await draftRefresh(u);
      if (saved) {
        await refresh();
        setNotice(saved + " offline record(s) synced.");
      }
    } catch (e) {
      setMessage(err(e));
    } finally {
      syncLock.current = false;
    }
  };
  useEffect(() => {
    if (user && online) void sync(user);
  }, [user, online]);
  useEffect(()=>{
    if(!user||!online)return;let active=true;let inFlight=false;
    const update=async()=>{if(document.visibilityState!=="visible"||inFlight)return;inFlight=true;const seq=++refreshSequence.current;try{const next=await api<Data>("data");if(active&&seq===refreshSequence.current){setData(next);setDataReady(true);}}catch{}finally{inFlight=false}};
    const timer=setInterval(()=>void update(),60000);
    const onFocus=()=>void update();window.addEventListener("focus",onFocus);
    return()=>{active=false;clearInterval(timer);window.removeEventListener("focus",onFocus)};
  },[user,online]);
  const navigate = (t: Tab) => {
    setCaseSeed(null);
    setTab(t);
    setEditing(null);
    setView(null);
    setIdea(null);
    setCompare(null);
    setSidebar(false);
    if (t === "Add Record" && user) setEditing(newRecord(user.name));
  };
  const launch = (r: RecordData) => {
    setView(null);
    setCompare(null);
    setTab("Add Record");
    setEditing(r);
  };
  const saveRecord = async (r: RecordData) => {
    if (!user) return;
    setBusy(true);
    try {
      if (!navigator.onLine) {
        await putDraft(user.username, r, true);
        await draftRefresh(user);
        setNotice("Saved offline. Will sync when connected.");
        navigate("Research Database");
        return;
      }
      try {
        await api("records/" + r.id, "PUT", r);
      } catch (e) {
        if (e instanceof TypeError) {
          await putDraft(user.username, r, true);
          await draftRefresh(user);
          setNotice("Connection interrupted. Record queued.");
          navigate("Research Database");
          return;
        }
        throw e;
      }
      try {
        await delDraft(user.username, r.id);
        await draftRefresh(user);
      } catch (e) {
        setNotice(
          "Saved to shared database; local draft could not be removed.",
        );
      }
      navigate("Research Database");
      setNotice("Research record saved.");
      try {
        await refresh();
      } catch {}
    } finally {
      setBusy(false);
    }
  };
  const remove = async (r: RecordData) => {
    if (
      !confirm(
        "Delete " +
          r.name +
          " and all its research points? This affects everyone.",
      )
    )
      return;
    try {
      await api("records/" + r.id + "?version=" + r.version, "DELETE");
      setView(null);
      setNotice("Record deleted.");
      await refresh();
    } catch (e) {
      setMessage(err(e));
    }
  };
  const saveIdea = async (i: IdeaData) => {
    setBusy(true);
    try {
      await api("ideas/" + i.id, "PUT", i);
      setIdea(null);
      setNotice("Brainstorming note saved.");
      try {
        await refresh();
      } catch {}
    } finally {
      setBusy(false);
    }
  };
  const deleteIdea = async (i: IdeaData) => {
    if (!confirm("Delete this brainstorming entry?")) return;
    try {
      await api("ideas/" + i.id + "?version=" + i.version, "DELETE");
      setIdea(null);
      await refresh();
      setNotice("Note deleted.");
    } catch (e) {
      setMessage(err(e));
    }
  };
  const logout = async () => {
    try {
      await api("logout", "POST", {});
      refreshSequence.current++;
      setUser(null);
      setData(empty);
      setDataReady(false);
      setDrafts([]);
      setEditing(null);
      setView(null);
      setIdea(null);
      setCompare(null);
      setTab("Overview");
    } catch (e) {
      setMessage(err(e));
    }
  };
  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      setNotice("Copied to clipboard.");
    } catch (e) {
      setMessage(err(e));
    }
  };
  if (loading) return <div className="loading">Loading workspace…</div>;
  if (!user)
    return (
      <Login
        error={loginError}
        onLogin={async (username, password) => {
          setLoginError("");
          await api("login", "POST", { username, password });
          await session();
        }}
        theme={theme}
        toggle={() => setTheme(theme === "dark" ? "light" : "dark")}
      />
    );
  return (
    <div className="shell">
      {sidebar && (
        <button
          className="mobile-scrim"
          onClick={() => setSidebar(false)}
          aria-label="Close navigation"
        />
      )}
      <aside className={"sidebar " + (sidebar ? "visible" : "")}>
        <div className="brand">
          <div className="brandmark">
            <Layers size={22} strokeWidth={2} />
          </div>
          <div>
            <strong>Fieldwork</strong>
            <small>Research workspace</small>
          </div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {tabs.map(([t, Icon]) => (
            <button
              key={t}
              onClick={() => navigate(t)}
              className={tab === t ? "active" : ""}
            >
              <Icon size={18} />
              <span>{t}</span>
              {t === "Add Record" && <span className="nav-plus">+</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="account">
            <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>{user.name}</strong>
              <small>Private workspace</small>
            </div>
          </div>
          <button className="logout" onClick={() => void logout()}>
            <LogOut size={17} /> Switch profile
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="top-left">
            <IconButton label="Menu" onClick={() => setSidebar(!sidebar)}>
              <Menu size={20} />
            </IconButton>
            <span className="crumb">
              Workspace <ChevronRight size={14} /> <b>{tab}</b>
            </span>
          </div>
          <div className="top-actions">
            <span className={"connection " + (online ? "" : "offline")}>
              {online ? <span className="dot" /> : <WifiOff size={15} />}{" "}
              {online ? "Online" : "Offline"}
            </span>
            <IconButton
              label="Refresh shared data"
              disabled={!online}
              onClick={() =>
                void refresh()
                  .then(() => setNotice("Workspace refreshed."))
                  .catch(() => {})
              }
            >
              <RefreshCw size={18} />
            </IconButton>
            <IconButton
              label="Switch theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </IconButton>
          </div>
        </header>
        <main className="content">
          {message && (
            <div className="banner" role="alert">
              <span>{message}</span>
              <IconButton label="Dismiss" onClick={() => setMessage("")}>
                <X size={16} />
              </IconButton>
            </div>
          )}
          {!online && (
            <div className="banner">
              <WifiOff size={17} /> Offline. Record drafts stay on this device
              until they can sync.
            </div>
          )}
          {!dataReady && (
            <div className="banner">
              Shared research is not loaded yet. Refresh when connected.
            </div>
          )}
          {tab === "Overview" && (
            <>
              <div className="heading">
                <div>
                  <h1>Overview</h1>
                  <p>
                    Discover real problems, connect evidence, and explore possibilities together.
                  </p>
                </div>
                <div className="button-group"><Button onClick={() => navigate("Add Record")}><Plus size={18}/> Add field record</Button><Button primary onClick={()=>{navigate("Problems");setCaseSeed(newProblem())}}><Plus size={18}/> New problem</Button></div>
              </div>
              <div className="metrics problem-metrics">
                {[
                  [ListChecks, "Problem cases", (data.problems||[]).length],
                  [Layers, "Recurring cases", (data.problems||[]).filter(p=>recurring(p,data.records)).length],
                  [Building2, "Businesses researched", data.records.length],
                  [Lightbulb, "Brainstorming entries", data.ideas.length],
                ].map(([Icon, label, n]) => {
                  const I = Icon as typeof Building2;
                  return (
                    <div className="metric" key={String(label)}>
                      <div className="metric-top">
                        <I size={19} />
                        <span>{String(label)}</span>
                      </div>
                      <strong>{dataReady ? String(n) : "—"}</strong>
                    </div>
                  );
                })}
              </div>
              <section className="panel"><div className="panel-head"><div><h2>Recently investigated problems</h2><p>{data.records.reduce((n,r)=>n+r.points.filter(p=>p.kind==="Problem").length,0)} raw problem observations collected.</p></div><Button onClick={()=>navigate("Problems")}>Open problems <ChevronRight size={16}/></Button></div>
              {(data.problems||[]).length?(data.problems||[]).slice(0,5).map(p=><button className="record-row clickable" key={p.id} onClick={()=>{navigate("Problems");setCaseSeed(p)}}><div className="row-icon"><ListChecks size={18}/></div><div className="row-main"><strong>{p.title}</strong><small>{p.status} · {sourceIds(p,data.records).length} linked businesses</small></div><ChevronRight size={17}/></button>):<Empty icon={ListChecks} title="No investigated problems yet" description="Document a problem directly or link evidence from a business visit." action={<Button primary onClick={()=>{navigate("Problems");setCaseSeed(newProblem())}}><Plus size={16}/> Document a problem</Button>}/>}</section>
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Recent records</h2>
                    <p>Most recently updated research.</p>
                  </div>
                  <Button onClick={() => navigate("Research Database")}>
                    View database <ChevronRight size={16} />
                  </Button>
                </div>
                {data.records.length ? (
                  <RecordRows
                    records={data.records.slice(0, 5)}
                    open={(r) => {
                      navigate("Research Database");
                      setView(r);
                    }}
                  />
                ) : (
                  <Empty
                    icon={Building2}
                    title="No business records yet"
                    description="Start with your first visit. Your shared research will appear here."
                    action={
                      <Button primary onClick={() => navigate("Add Record")}>
                        <Plus size={16} /> Add first record
                      </Button>
                    }
                  />
                )}
              </section>
              <DraftList
                drafts={drafts}
                open={launch}
                remove={async (d) => {
                  if (confirm("Discard this local draft?")) {
                    await delDraft(user.username, d.record.id);
                    await draftRefresh(user);
                  }
                }}
              />
            </>
          )}
          {tab === "Add Record" && editing && (
            <RecordEditor
              key={editing.id}
              initial={editing}
              user={user}
              researchers={researchers}
              busy={busy}
              onSave={saveRecord}
              onCancel={() => navigate("Research Database")}
              onDraft={async () => {
                await draftRefresh(user);
              }}
              latest={data.records.find((r) => r.id === editing.id)}
            />
          )}
          {tab === "Research Database" &&
            (compare ? (
              <Compare records={compare.map(r=>data.records.find(x=>x.id===r.id)||r)} close={() => setCompare(null)} />
            ) : view ? (
              <RecordDetail
                record={data.records.find((r) => r.id === view.id) || view}
                back={() => setView(null)}
                edit={() =>
                  launch(data.records.find((r) => r.id === view.id) || view)
                }
                remove={() =>
                  void remove(
                    data.records.find((r) => r.id === view.id) || view,
                  )
                }
                copy={copy}
                notify={setNotice}
              />
            ) : (
              <>
                <DatabaseView
                  records={data.records}
                  open={setView}
                  edit={launch}
                  remove={remove}
                  compare={setCompare}
                  notify={setNotice}
                  copy={copy}
                  add={() => navigate("Add Record")}
                />
                <DraftList
                  drafts={drafts}
                  open={launch}
                  remove={async (d) => {
                    if (confirm("Discard this local draft?")) {
                      await delDraft(user.username, d.record.id);
                      await draftRefresh(user);
                    }
                  }}
                />
              </>
            ))}
          {(tab === "Problems"||tab==="Recurring Problems")&&(
            <>
              <ProblemCases key={tab} data={data} onlyRecurring={tab==="Recurring Problems"} seed={caseSeed} clearSeed={()=>setCaseSeed(null)} refresh={refresh} notify={setNotice} openRecord={r=>{navigate("Research Database");setView(r)}} openIdea={i=>{navigate("Brainstorming");setIdea(i)}} brainstorm={p=>{navigate("Brainstorming");setIdea({...newIdea(),title:p.title,problem:p.description||p.title,businesses:sourceIds(p,data.records),pointIds:p.pointIds})}}/>
              {tab==="Problems"&&<Problems records={data.records} notify={setNotice} open={r=>{navigate("Research Database");setView(r)}} investigate={(r,p)=>{setCaseSeed({...newProblem(),title:p.text.slice(0,240),description:p.text,tags:p.tags,businessIds:[r.id],pointIds:[p.id]})}} brainstorm={(r,p)=>{navigate("Brainstorming");setIdea({...newIdea(),problem:p.text,businesses:[r.id],pointIds:[p.id]})}}/>}
            </>
          )}
          {tab==="Summaries"&&<Summaries/>}
          {tab === "Brainstorming" &&
            (idea ? (
              <IdeaEditor
                key={idea.id}
                initial={idea}
                records={data.records}
                busy={busy}
                save={saveIdea}
                cancel={() => setIdea(null)}
                remove={() => void deleteIdea(idea)}
              />
            ) : (
              <Ideas ideas={data.ideas} edit={setIdea} notify={setNotice} />
            ))}
          {tab === "Settings" && (
            <SettingsView
              data={data}
              user={user}
              drafts={drafts}
              theme={theme}
              changeTheme={setTheme}
              refresh={refresh}
              notify={setNotice}
              sync={() => void sync(user)}
              clear={async () => {
                if (confirm("Clear all local drafts for your account?")) {
                  await clearDrafts(user.username);
                  await draftRefresh(user);
                  setNotice("Local drafts cleared.");
                }
              }}
            />
          )}
          <footer>
            Fieldwork <span>·</span> Private research workspace <span>·</span>{" "}
            Built by Picky Pixel · Powered by Picky Studios
          </footer>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {notice}
        </div>
      )}
    </div>
  );
}
function Login({
  error,
  onLogin,
  theme,
  toggle,
}: {
  error: string;
  onLogin: (u: string, p: string) => Promise<void>;
  theme: string;
  toggle: () => void;
}) {
  const [profiles, setProfiles] = useState<{username:string;name:string}[]>([]);
  const [required, setRequired] = useState(true);
  const [p, sp] = useState("");
  const [busy, sb] = useState(false);
  const [e, se] = useState("");
  useEffect(()=>{api<{profiles:{username:string;name:string}[];passwordRequired:boolean}>("profiles").then(v=>{setProfiles(v.profiles);setRequired(v.passwordRequired);}).catch(x=>se(err(x)));},[]);
  return <div className="login-page"><div className="login-theme"><IconButton label="Switch theme" onClick={toggle}>{theme === "dark" ? <Sun size={19}/> : <Moon size={19}/>}</IconButton></div><div className="login-card"><div className="brandmark big"><Layers size={28}/></div><h1>Fieldwork</h1><p>Who's researching today?</p>{required&&<label className="field"><span>Shared workspace password</span><input type="password" autoComplete="current-password" value={p} onChange={ev=>sp(ev.target.value)}/></label>}{profiles.map(profile=><button key={profile.username} className="btn profile-choice" disabled={busy||(required&&!p)} onClick={async()=>{sb(true);se("");try{await onLogin(profile.username,p);}catch(x){se(err(x));}finally{sb(false);}}}>{profile.name} <ChevronRight size={17}/></button>)}{(e||error)&&<div className="form-error" role="alert">{e||error}</div>}</div><footer>Built by Picky Pixel · Powered by Picky Studios</footer></div>;
}
function DraftList({
  drafts,
  open,
  remove,
}: {
  drafts: Draft[];
  open: (r: RecordData) => void;
  remove: (d: Draft) => void;
}) {
  if (!drafts.length) return null;
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Local drafts</h2>
          <p>Stored on this device only until submitted.</p>
        </div>
      </div>
      {drafts.map((d) => (
        <div className="record-row" key={d.key}>
          <div className="row-icon">
            <FileText size={18} />
          </div>
          <div className="row-main">
            <strong>{d.record.name || "Untitled record"}</strong>
            <small>
              {d.queued ? "Pending sync" : "Unsubmitted draft"} ·{" "}
              {new Date(d.updated).toLocaleString()}
            </small>
          </div>
          <Button onClick={() => open(d.record)}>Resume</Button>
          <IconButton label="Discard draft" onClick={() => remove(d)}>
            <Trash2 size={16} />
          </IconButton>
        </div>
      ))}
    </section>
  );
}
function RecordRows({
  records,
  open,
}: {
  records: RecordData[];
  open: (r: RecordData) => void;
}) {
  return (
    <>
      {records.map((r) => (
        <button
          className="record-row clickable"
          key={r.id}
          onClick={() => open(r)}
        >
          <div className="row-icon">
            <Building2 size={18} />
          </div>
          <div className="row-main">
            <strong>{r.name}</strong>
            <small>
              {[r.category, r.locality, r.researcher]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </div>
          <span className="muted">
            {r.points.filter((p) => p.kind === "Problem").length} problems
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </>
  );
}
function RecordEditor({
  initial,
  user,
  researchers,
  busy,
  onSave,
  onCancel,
  onDraft,
  latest,
}: {
  initial: RecordData;
  user: User;
  researchers: string[];
  busy: boolean;
  onSave: (r: RecordData) => Promise<void>;
  onCancel: () => void;
  onDraft: () => Promise<void>;
  latest?: RecordData;
}) {
  const [r, setR] = useState(initial),
    [dirty, setDirty] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  const change = (next: RecordData) => {
    setR(next);
    setDirty(true);
    setSaved(false);
    void putDraft(user.username, next)
      .then(() => {
        setSaved(true);
        return onDraft();
      })
      .catch(() =>
        setError(
          "Draft storage unavailable. Do not close this page until saved.",
        ),
      );
  };
  const field = (k: keyof RecordData, v: string) => change({ ...r, [k]: v });
  const formField = (
    k: "products" | "digital" | "practices" | "notes",
    v: string,
  ) => change({ ...r, fields: { ...r.fields, [k]: v } });
  const patchPoint = (id: string, patch: Partial<Point>) =>
    change({
      ...r,
      points: r.points.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  const move = (id: string, dir: number) => {
    const a = [...r.points],
      idx = a.findIndex((p) => p.id === id),
      same = a.filter((p) => p.kind === a[idx].kind),
      other = same[same.findIndex((p) => p.id === id) + dir];
    if (!other) return;
    const j = a.findIndex((p) => p.id === other.id);
    [a[idx], a[j]] = [a[j], a[idx]];
    change({ ...r, points: a });
  };
  const submit = async () => {
    setError("");
    try {
      await onSave({ ...r, points: r.points.filter((p) => p.text.trim()) });
    } catch (e) {
      setError(err(e));
      if (e instanceof ApiError && e.status === 409) {
        await putDraft(user.username, r).catch(() => {});
      }
    }
  };
  return (
    <>
      <div className="heading">
        <div>
          <button className="back" onClick={onCancel}>
            <ArrowLeft size={16} /> Research database
          </button>
          <h1>{initial.version ? "Edit record" : "Add business record"}</h1>
          <p>Only the business name is required. Add details as you go.</p>
        </div>
        <span className="draft-status">
          {saved ? (
            <>
              <Check size={15} /> Draft saved on device
            </>
          ) : dirty ? (
            "Saving draft…"
          ) : (
            "New research"
          )}
        </span>
      </div>
      {error && (
        <div className="banner" role="alert">
          {error}
          {error.includes("changed") && (
            <Button
              onClick={() => {
                if (confirm("Keep your draft as a separate new record?")) {
                  change({
                    ...r,
                    id: uid(),
                    version: 0,
                    points: r.points.map((p) => ({ ...p, id: uid() })),
                  });
                  setError("");
                }
              }}
            >
              Save as separate record
            </Button>
          )}
        </div>
      )}
      {latest && latest.version !== r.version && (
        <div className="banner">
          The shared version is newer than this draft. Saving this version will
          not overwrite it.{" "}
          <Button
            onClick={() => download("draft-" + r.id + ".txt", recordText(r))}
          >
            Export draft
          </Button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <section className="panel form-section">
          <h2>Business details</h2>
          <div className="field-grid">
            <Field
              label="Business name"
              value={r.name}
              onChange={(v) => field("name", v)}
              placeholder="Enter business name"
              required
            />
            <Field
              label="Category"
              value={r.category}
              onChange={(v) => field("category", v)}
              placeholder="e.g. Café, retail, services"
            />
            <Field
              label="Locality"
              value={r.locality}
              onChange={(v) => field("locality", v)}
              placeholder="Area or neighbourhood"
            />
            <Field
              label="Visit date"
              type="date"
              value={r.visitDate}
              onChange={(v) => field("visitDate", v)}
            />
            <Select
              label="Researcher"
              value={r.researcher}
              options={[
                ...new Set(
                  [user.name, ...researchers, r.researcher].filter(Boolean),
                ),
              ]}
              onChange={(v) => field("researcher", v)}
              all="Not specified"
            />
          </div>
        </section>
        <section className="panel form-section">
          <h2>Current business</h2>
          <div className="field-grid">
            <Field
              label="Products and services"
              area
              value={r.fields.products}
              onChange={(v) => formField("products", v)}
              placeholder="What does the business offer?"
            />
            <Field
              label="Existing digital presence"
              area
              value={r.fields.digital}
              onChange={(v) => formField("digital", v)}
              placeholder="Website, social media, digital tools…"
            />
            <div className="span-two">
              <Field
                label="Current business practices"
                area
                value={r.fields.practices}
                onChange={(v) => formField("practices", v)}
                placeholder="How does the business currently operate?"
              />
            </div>
          </div>
        </section>
        <section className="panel form-section">
          <h2>Research points</h2>
          <p className="muted">
            Keep each finding separate. Mark its source and add tags if useful.
          </p>
          {kinds.map((kind) => {
            const pts = r.points.filter((p) => p.kind === kind);
            return (
              <div className="point-group" key={kind}>
                <div className="group-head">
                  <h3>
                    {kind === "Problem"
                      ? "Problems identified"
                      : kind === "Existing solution"
                        ? "Existing solutions"
                        : kind}
                  </h3>
                  <span>{pts.length}</span>
                </div>
                {pts.map((p, i) => (
                  <div className="point-edit" key={p.id}>
                    <div className="point-controls">
                      <span className="point-index">{i + 1}</span>
                      <select
                        aria-label="Point source"
                        value={p.source}
                        onChange={(e) =>
                          patchPoint(p.id, {
                            source: e.target.value as Point["source"],
                          })
                        }
                      >
                        <option>Reported</option>
                        <option>Observed</option>
                      </select>
                      <div className="point-actions">
                        <IconButton
                          label="Move point up"
                          disabled={i === 0}
                          onClick={() => move(p.id, -1)}
                        >
                          <ArrowUp size={15} />
                        </IconButton>
                        <IconButton
                          label="Move point down"
                          disabled={i === pts.length - 1}
                          onClick={() => move(p.id, 1)}
                        >
                          <ArrowDown size={15} />
                        </IconButton>
                        <IconButton
                          label="Delete point"
                          onClick={() =>
                            change({
                              ...r,
                              points: r.points.filter((x) => x.id !== p.id),
                            })
                          }
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    </div>
                    <textarea
                      aria-label={kind + " point " + (i + 1)}
                      rows={2}
                      value={p.text}
                      onChange={(e) =>
                        patchPoint(p.id, { text: e.target.value })
                      }
                      placeholder="Describe one finding…"
                    />
                    <TagInput
                      initial={p.tags}
                      onChange={(tags) => patchPoint(p.id, { tags })}
                    />
                  </div>
                ))}
                <Button
                  onClick={() =>
                    change({
                      ...r,
                      points: [
                        ...r.points,
                        {
                          id: uid(),
                          kind,
                          source:
                            kind === "Personal observation" ||
                            kind === "Customer observation"
                              ? "Observed"
                              : "Reported",
                          text: "",
                          tags: [],
                        },
                      ],
                    })
                  }
                >
                  <Plus size={16} /> Add point
                </Button>
              </div>
            );
          })}
        </section>
        <section className="panel form-section">
          <h2>Additional details</h2>
          <Field
            label="Additional notes"
            value={r.fields.notes}
            area
            onChange={(v) => formField("notes", v)}
          />
          <h3>Custom fields</h3>
          {r.fields.custom.map((c, i) => (
            <div className="custom-row" key={i}>
              <Field
                label="Field name"
                value={c.label}
                onChange={(v) =>
                  change({
                    ...r,
                    fields: {
                      ...r.fields,
                      custom: r.fields.custom.map((x, j) =>
                        i === j ? { ...x, label: v } : x,
                      ),
                    },
                  })
                }
              />
              <Field
                label="Value"
                value={c.value}
                onChange={(v) =>
                  change({
                    ...r,
                    fields: {
                      ...r.fields,
                      custom: r.fields.custom.map((x, j) =>
                        i === j ? { ...x, value: v } : x,
                      ),
                    },
                  })
                }
              />
              <IconButton
                label="Remove custom field"
                onClick={() =>
                  change({
                    ...r,
                    fields: {
                      ...r.fields,
                      custom: r.fields.custom.filter((_, j) => j !== i),
                    },
                  })
                }
              >
                <Trash2 size={17} />
              </IconButton>
            </div>
          ))}
          <Button
            onClick={() =>
              change({
                ...r,
                fields: {
                  ...r.fields,
                  custom: [...r.fields.custom, { label: "", value: "" }],
                },
              })
            }
          >
            <Plus size={15} /> Add custom field
          </Button>
        </section>
        <div className="savebar">
          <Button onClick={onCancel}>Close editor</Button>
          <Button primary type="submit" disabled={busy || !r.name.trim()}>
            <Check size={18} />
            {busy
              ? "Saving…"
              : navigator.onLine
                ? "Save record"
                : "Queue for sync"}
          </Button>
        </div>
      </form>
    </>
  );
}
function DatabaseView({
  records,
  open,
  edit,
  remove,
  compare,
  notify,
  copy,
  add,
}: {
  records: RecordData[];
  open: (r: RecordData) => void;
  edit: (r: RecordData) => void;
  remove: (r: RecordData) => void;
  compare: (r: RecordData[]) => void;
  notify: (s: string) => void;
  copy: (s: string) => void;
  add: () => void;
}) {
  const [query, sq] = useState(""),
    [cat, sc] = useState(""),
    [local, sl] = useState(""),
    [res, sr] = useState(""),
    [tag, st] = useState(""),
    [from, sf] = useState(""),
    [to, sto] = useState(""),
    [sort, ss] = useState("Updated recently"),
    [selected, sel] = useState<string[]>([]),
    [filters, showFilters] = useState(false);
  const options = (a: string[]) => [...new Set(a.filter(Boolean))].sort();
  const filtered = useMemo(
    () =>
      records
        .filter(
          (r) =>
            (!query ||
              [
                r.name,
                r.category,
                r.locality,
                r.researcher,
                ...Object.values(r.fields).map((v) =>
                  typeof v === "string" ? v : JSON.stringify(v),
                ),
                ...r.points.flatMap((p) => [p.text, ...p.tags]),
              ]
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase())) &&
            (!cat || r.category === cat) &&
            (!local || r.locality === local) &&
            (!res || r.researcher === res) &&
            (!tag ||
              r.points.some(
                (p) => p.kind === "Problem" && p.tags.includes(tag),
              )) &&
            (!from || (r.visitDate && r.visitDate >= from)) &&
            (!to || (r.visitDate && r.visitDate <= to)),
        )
        .sort((a, b) =>
          sort === "Business A–Z"
            ? a.name.localeCompare(b.name)
            : sort === "Visit date newest"
              ? b.visitDate.localeCompare(a.visitDate)
              : sort === "Category"
                ? a.category.localeCompare(b.category)
                : sort === "Locality"
                  ? a.locality.localeCompare(b.locality)
                  : b.updatedAt.localeCompare(a.updatedAt),
        ),
    [records, query, cat, local, res, tag, from, to, sort],
  );
  const picked = records.filter((r) => selected.includes(r.id));
  const all =
    filtered.length > 0 && filtered.every((r) => selected.includes(r.id));
  return (
    <>
      <div className="heading">
        <div>
          <h1>Research database</h1>

          <p>Search and compare the businesses your team has visited.</p>
        </div>
        <Button primary onClick={add}>
          <Plus size={17} /> Add record
        </Button>
      </div>
      <section className="panel database">
        <div className="toolbar">
          <div className="search">
            <Search size={18} />
            <input
              aria-label="Search research"
              placeholder="Search businesses, notes, points…"
              value={query}
              onChange={(e) => sq(e.target.value)}
            />
          </div>
          <Button onClick={() => showFilters(!filters)}>
            <ListChecks size={16} /> Filters
            {[cat, local, res, tag, from, to].filter(Boolean).length
              ? " (" +
                [cat, local, res, tag, from, to].filter(Boolean).length +
                ")"
              : ""}
          </Button>
          <select
            aria-label="Sort records"
            value={sort}
            onChange={(e) => ss(e.target.value)}
          >
            {[
              "Updated recently",
              "Business A–Z",
              "Visit date newest",
              "Category",
              "Locality",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {filters && (
          <div className="filters">
            <Select
              label="Category"
              value={cat}
              onChange={sc}
              options={options(records.map((r) => r.category))}
              all="All categories"
            />
            <Select
              label="Locality"
              value={local}
              onChange={sl}
              options={options(records.map((r) => r.locality))}
              all="All localities"
            />
            <Select
              label="Researcher"
              value={res}
              onChange={sr}
              options={options(records.map((r) => r.researcher))}
              all="All researchers"
            />
            <Select
              label="Problem tag"
              value={tag}
              onChange={st}
              options={options(
                records.flatMap((r) =>
                  r.points
                    .filter((p) => p.kind === "Problem")
                    .flatMap((p) => p.tags),
                ),
              )}
              all="All tags"
            />
            <Field label="Visit from" type="date" value={from} onChange={sf} />
            <Field label="Visit until" type="date" value={to} onChange={sto} />
            <Button
              onClick={() => {
                sc("");
                sl("");
                sr("");
                st("");
                sf("");
                sto("");
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
        <div className="selection">
          <span>
            {filtered.length} of {records.length} records
            {picked.length ? " · " + picked.length + " selected" : ""}
          </span>
          <div className="button-group">
            <Button
              disabled={picked.length < 2}
              onClick={() => compare(picked)}
            >
              <Layers size={16} /> Compare
            </Button>
            <Button
              disabled={!picked.length}
              onClick={() => copy(researchText(picked))}
            >
              <Copy size={15} /> Copy selected research
            </Button>
            <SummaryButton scope="all" label="Summarise all" disabled={!records.length}/><SummaryButton scope="selected" ids={picked.map(r=>r.id)} label="Summarise selected"/>
            <ExportMenu
              records={picked.length ? picked : filtered}
              notify={notify}
            />
          </div>
        </div>
        {!filtered.length ? (
          <Empty
            icon={Database}
            title={
              records.length ? "No matching records" : "Your database is empty"
            }
            description={
              records.length
                ? "Try a different search or clear the filters."
                : "Add a business to start building your shared research database."
            }
            action={
              !records.length ? (
                <Button primary onClick={add}>
                  <Plus size={16} /> Add record
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={all}
                      aria-label="Select all visible records"
                      onChange={() =>
                        sel(
                          all
                            ? selected.filter(
                                (id) => !filtered.some((r) => r.id === id),
                              )
                            : [
                                ...new Set([
                                  ...selected,
                                  ...filtered.map((r) => r.id),
                                ]),
                              ],
                        )
                      }
                    />
                  </th>
                  <th>Business</th>
                  <th>Category</th>
                  <th>Locality</th>
                  <th>Visit date</th>
                  <th>Researcher</th>
                  <th>Problems</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={"Select " + r.name}
                        checked={selected.includes(r.id)}
                        onChange={() =>
                          sel(
                            selected.includes(r.id)
                              ? selected.filter((id) => id !== r.id)
                              : [...selected, r.id],
                          )
                        }
                      />
                    </td>
                    <td>
                      <button className="table-name" onClick={() => open(r)}>
                        {r.name}
                      </button>
                    </td>
                    <td>{r.category || "—"}</td>
                    <td>{r.locality || "—"}</td>
                    <td>{date(r.visitDate)}</td>
                    <td>{r.researcher || "—"}</td>
                    <td>
                      {r.points.filter((p) => p.kind === "Problem").length}
                    </td>
                    <td>
                      <div className="button-group">
                        <IconButton
                          label={"Edit " + r.name}
                          onClick={() => edit(r)}
                        >
                          <Edit3 size={16} />
                        </IconButton>
                        <IconButton
                          label={"Delete " + r.name}
                          onClick={() => void remove(r)}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
function RecordDetail({
  record: r,
  back,
  edit,
  remove,
  copy,
  notify,
}: {
  record: RecordData;
  back: () => void;
  edit: () => void;
  remove: () => void;
  copy: (s: string) => void;
  notify: (s: string) => void;
}) {
  return (
    <>
      <div className="heading">
        <div>
          <button className="back" onClick={back}>
            <ArrowLeft size={16} /> Research database
          </button>
          <h1>{r.name}</h1>
          <SummaryButton scope="selected" ids={[r.id]}/>
          <p>
            {[r.category, r.locality].filter(Boolean).join(" · ") ||
              "Business research"}
          </p>
        </div>
        <div className="button-group">
          <Button onClick={() => copy(recordText(r))}>
            <Copy size={16} /> Copy
          </Button>
          <ExportMenu records={[r]} notify={notify} />
          <Button primary onClick={edit}>
            <Edit3 size={15} /> Edit
          </Button>
          <Button danger onClick={remove}>
            <Trash2 size={15} /> Delete
          </Button>
        </div>
      </div>
      <section className="panel form-section">
        <h2>Business details</h2>
        <dl className="detail-grid">
          <div>
            <dt>Visit date</dt>
            <dd>{date(r.visitDate)}</dd>
          </div>
          <div>
            <dt>Researcher</dt>
            <dd>{r.researcher || "—"}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{date(r.createdAt)}</dd>
          </div>
          <div>
            <dt>Last modified</dt>
            <dd>
              {date(r.updatedAt)}
              {r.updatedBy ? " · " + r.updatedBy : ""}
            </dd>
          </div>
          <div>
            <dt>Created by</dt>
            <dd>{r.createdBy || "—"}</dd>
          </div>
          {[
            ["Products and services", r.fields.products],
            ["Digital presence", r.fields.digital],
            ["Current practices", r.fields.practices],
            ["Additional notes", r.fields.notes],
            ...r.fields.custom.map((c) => [c.label, c.value]),
          ]
            .filter(([, v]) => v)
            .map(([k, v], i) => (
              <div key={i} className="span-two">
                <dt>{k}</dt>
                <dd className="pre">{v}</dd>
              </div>
            ))}
        </dl>
      </section>
      <section className="panel form-section">
        <h2>Research points</h2>
        {r.points.length ? (
          kinds
            .filter((k) => r.points.some((p) => p.kind === k))
            .map((k) => (
              <div className="point-group" key={k}>
                <h3>{k}</h3>
                {r.points
                  .filter((p) => p.kind === k)
                  .map((p) => (
                    <PointDisplay key={p.id} p={p} />
                  ))}
              </div>
            ))
        ) : (
          <p className="muted">No points recorded.</p>
        )}
      </section>
    </>
  );
}
function PointDisplay({ p }: { p: Point }) {
  return (
    <div className="point-display">
      <div className="point-bullet" />
      <div>
        <p>{p.text}</p>
        <div className="tag-row">
          <span className="source">{p.source}</span>
          {p.tags.map((t) => (
            <span className="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
function Compare({
  records,
  close,
}: {
  records: RecordData[];
  close: () => void;
}) {
  return (
    <>
      <div className="heading">
        <div>
          <button className="back" onClick={close}>
            <ArrowLeft size={16} /> Research database
          </button>
          <h1>Compare businesses</h1>
          <p>
            Side-by-side research across {records.length} selected businesses.
          </p>
        </div>
      </div>
      <section className="panel table-scroll compare">
        <table>
          <thead>
            <tr>
              <th>Research field</th>
              {records.map((r) => (
                <th key={r.id}>{r.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["Category", (r: RecordData) => r.category],
              ["Locality", (r: RecordData) => r.locality],
              ["Visit date", (r: RecordData) => r.visitDate],
              ["Researcher", (r: RecordData) => r.researcher],
              ["Products/services", (r: RecordData) => r.fields.products],
              ["Digital presence", (r: RecordData) => r.fields.digital],
              ["Business practices", (r: RecordData) => r.fields.practices],
              ["Notes", (r: RecordData) => r.fields.notes],
              [
                "Custom fields",
                (r: RecordData) =>
                  r.fields.custom
                    .map((c) => c.label + ": " + c.value)
                    .join("\n"),
              ],
            ].map(([k, f]) => (
              <tr key={k as string}>
                <th>{k as string}</th>
                {records.map((r) => (
                  <td className="pre" key={r.id}>
                    {(f as (r: RecordData) => string)(r) || "—"}
                  </td>
                ))}
              </tr>
            ))}
            {kinds.map((k) => (
              <tr key={k}>
                <th>{k}</th>
                {records.map((r) => (
                  <td key={r.id}>
                    {r.points
                      .filter((p) => p.kind === k)
                      .map((p) => (
                        <PointDisplay key={p.id} p={p} />
                      ))}
                    {!r.points.some((p) => p.kind === k) && "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
function Problems({
  records,
  open,
  notify,
  brainstorm,
  investigate,
}: {
  records: RecordData[];
  open: (r: RecordData) => void;
  notify: (s: string) => void;
  brainstorm: (r: RecordData, p: Point) => void;
  investigate: (r: RecordData, p: Point) => void;
}) {
  const [q, sq] = useState(""),
    [tag, st] = useState(""),
    [source, ss] = useState("");
  const all = records.flatMap((r) =>
    r.points.filter((p) => p.kind === "Problem").map((p) => ({ r, p })),
  );
  const list = all.filter(
    ({ r, p }) =>
      (!q ||
        [r.name, r.category, p.text, ...p.tags]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      (!tag || p.tags.includes(tag)) &&
      (!source || p.source === source),
  );
  const exportRecords = records
    .map((r) => ({
      ...r,
      points: list.filter((x) => x.r.id === r.id).map((x) => x.p),
    }))
    .filter((r) => r.points.length);
  return (
    <>
      <div className="heading">
        <div>
          <h2>Field evidence</h2>
          <p>
            Documented problems, with direct links to the original research.
          </p>
        </div>
        <div className="button-group"><SummaryButton scope="evidence" label="Summarise field evidence" disabled={!all.length}/><ExportMenu records={exportRecords} mode="points" notify={notify} /></div>
      </div>
      <section className="panel">
        <div className="toolbar">
          <div className="search">
            <Search size={18} />
            <input
              value={q}
              onChange={(e) => sq(e.target.value)}
              aria-label="Search problems"
              placeholder="Search problems…"
            />
          </div>
          <select
            aria-label="Problem tag"
            value={tag}
            onChange={(e) => st(e.target.value)}
          >
            <option value="">All tags</option>
            {[...new Set(all.flatMap((x) => x.p.tags))].sort().map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            aria-label="Source"
            value={source}
            onChange={(e) => ss(e.target.value)}
          >
            <option value="">All sources</option>
            <option>Reported</option>
            <option>Observed</option>
          </select>
        </div>
        <div className="selection">
          <span>{list.length} documented problems</span>
        </div>
        {list.length ? (
          list.map(({ r, p }) => (
            <div className="problem-row" key={p.id}>
              <div className="row-main">
                <p>{p.text}</p>
                <div className="tag-row">
                  <button onClick={() => open(r)} className="link">
                    {r.name} <ChevronRight size={13} />
                  </button>
                  <span className="source">{p.source}</span>
                  {p.tags.map((t) => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <Button onClick={()=>investigate(r,p)}><Plus size={16}/> Investigate</Button>
              <Button onClick={() => brainstorm(r, p)}>
                <Lightbulb size={16} /> Explore
              </Button>
            </div>
          ))
        ) : (
          <Empty
            icon={ListChecks}
            title={
              all.length ? "No matching problems" : "No problems documented yet"
            }
            description={
              all.length
                ? "Try changing the filters."
                : "Problems added to business records will appear here automatically."
            }
          />
        )}
      </section>
    </>
  );
}
function Ideas({
  ideas,
  edit,
  notify,
}: {
  ideas: IdeaData[];
  edit: (i: IdeaData) => void;
  notify: (s: string) => void;
}) {
  const [q, sq] = useState(""),
    [status, ss] = useState("");
  const filtered = ideas.filter(
    (i) =>
      (!q ||
        [i.title, i.problem, i.ideas, i.solutions, i.notes]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      (!status || i.status === status),
  );
  return (
    <>
      <div className="heading">
        <div>
          <h1>Brainstorming</h1>
          <p>Link research findings and explore possible solutions together.</p>
        </div>
        <Button primary onClick={() => edit(newIdea())}>
          <Plus size={17} /> New idea
        </Button>
      </div>
      <section className="panel">
        <div className="toolbar">
          <div className="search">
            <Search size={18} />
            <input
              value={q}
              onChange={(e) => sq(e.target.value)}
              placeholder="Search brainstorming…"
              aria-label="Search brainstorming"
            />
          </div>
          <select
            value={status}
            onChange={(e) => ss(e.target.value)}
            aria-label="Filter status"
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <ExportMenu
            records={[]}
            ideas={filtered}
            mode="ideas"
            notify={notify}
          />
        </div>
        {filtered.length ? (
          filtered.map((i) => (
            <button
              className="record-row clickable"
              key={i.id}
              onClick={() => edit(i)}
            >
              <div className="row-icon">
                <Lightbulb size={18} />
              </div>
              <div className="row-main">
                <strong>{i.title}</strong>
                <small>
                  {i.problem || "No problem specified"} · {i.researcher}
                </small>
              </div>
              <span className="source">{i.status}</span>
              <ChevronRight size={17} />
            </button>
          ))
        ) : (
          <Empty
            icon={Lightbulb}
            title={ideas.length ? "No matching ideas" : "Start with a problem"}
            description={
              ideas.length
                ? "Try another search."
                : "Create a brainstorming note, or explore a problem from the Problems section."
            }
            action={
              <Button primary onClick={() => edit(newIdea())}>
                <Plus size={16} /> New idea
              </Button>
            }
          />
        )}
      </section>
    </>
  );
}
function IdeaEditor({
  initial,
  records,
  busy,
  save,
  cancel,
  remove,
}: {
  initial: IdeaData;
  records: RecordData[];
  busy: boolean;
  save: (i: IdeaData) => Promise<void>;
  cancel: () => void;
  remove: () => void;
}) {
  const [i, si] = useState(initial),
    [error, se] = useState(""),
    [query, sq] = useState("");
  const patch = (k: keyof IdeaData, v: string) => si({ ...i, [k]: v });
  const points = records
    .flatMap((r) => r.points.map((p) => ({ r, p })))
    .filter(
      ({ r, p }) =>
        !query ||
        [r.name, p.text, ...p.tags]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  return (
    <>
      <div className="heading">
        <div>
          <button className="back" onClick={cancel}>
            <ArrowLeft size={16} /> Brainstorming
          </button>
          <h1>
            {initial.version
              ? "Edit brainstorming entry"
              : "New brainstorming entry"}
          </h1>
          {initial.version > 0 && (
            <p>
              Created by {initial.researcher} · Updated{" "}
              {date(initial.updatedAt)}
              {initial.updatedBy ? " by " + initial.updatedBy : ""}
            </p>
          )}
        </div>
        {initial.version > 0 && (
          <Button danger onClick={remove}>
            <Trash2 size={16} /> Delete
          </Button>
        )}
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          se("");
          try {
            await save(i);
          } catch (e) {
            se(err(e));
          }
        }}
      >
        {error && (
          <div className="banner" role="alert">
            {error}
            <Button
              onClick={() => download("brainstorm-draft.txt", ideaText([i]))}
            >
              Export draft
            </Button>
          </div>
        )}
        <section className="panel form-section">
          <div className="field-grid">
            <Field
              label="Title"
              value={i.title}
              onChange={(v) => patch("title", v)}
              required
            />
            <Select
              label="Status"
              options={statuses}
              value={i.status}
              onChange={(v) => patch("status", v)}
            />
          </div>
          <Field
            label="Problem being explored"
            area
            value={i.problem}
            onChange={(v) => patch("problem", v)}
          />
        </section>
        <section className="panel form-section">
          <h2>Linked research</h2>
          <p className="muted">
            Select businesses and individual research points manually.
          </p>
          <h3>Related businesses</h3>
          <div className="link-list">
            {records.length ? (
              records.map((r) => (
                <label className="check-row" key={r.id}>
                  <input
                    type="checkbox"
                    checked={i.businesses.includes(r.id)}
                    onChange={() =>
                      si({
                        ...i,
                        businesses: i.businesses.includes(r.id)
                          ? i.businesses.filter((x) => x !== r.id)
                          : [...i.businesses, r.id],
                      })
                    }
                  />
                  {r.name}
                </label>
              ))
            ) : (
              <p className="muted">No businesses to link.</p>
            )}
          </div>
          <h3>Related research points</h3>
          <div className="search">
            <Search size={17} />
            <input
              aria-label="Search available points"
              placeholder="Find a research point"
              value={query}
              onChange={(e) => sq(e.target.value)}
            />
          </div>
          <div className="link-list">
            {points.length ? (
              points.map(({ r, p }) => (
                <label className="check-row" key={p.id}>
                  <input
                    type="checkbox"
                    checked={i.pointIds.includes(p.id)}
                    onChange={() =>
                      si({
                        ...i,
                        pointIds: i.pointIds.includes(p.id)
                          ? i.pointIds.filter((x) => x !== p.id)
                          : [...i.pointIds, p.id],
                      })
                    }
                  />
                  <span>
                    {p.text}
                    <small>
                      {r.name} · {p.kind}
                    </small>
                  </span>
                </label>
              ))
            ) : (
              <p className="muted">No matching research points.</p>
            )}
            {i.pointIds
              .filter(
                (id) => !records.some((r) => r.points.some((p) => p.id === id)),
              )
              .map((id) => (
                <label className="check-row" key={id}>
                  <input
                    type="checkbox"
                    checked
                    onChange={() =>
                      si({ ...i, pointIds: i.pointIds.filter((x) => x !== id) })
                    }
                  />{" "}
                  Removed research point (unlink)
                </label>
              ))}
            {i.businesses
              .filter((id) => !records.some((r) => r.id === id))
              .map((id) => (
                <label className="check-row" key={id}>
                  <input
                    type="checkbox"
                    checked
                    onChange={() =>
                      si({
                        ...i,
                        businesses: i.businesses.filter((x) => x !== id),
                      })
                    }
                  />{" "}
                  Removed business (unlink)
                </label>
              ))}
          </div>
        </section>
        <section className="panel form-section">
          <h2>Brainstorming notes</h2>
          {(
            [
              ["ideas", "Potential ideas"],
              ["solutions", "Possible solutions"],
              ["questions", "Questions"],
              ["notes", "Additional notes"],
              ["externalNotes", "External summaries (manually pasted)"],
            ] as const
          ).map(([k, l]) => (
            <Field
              key={k}
              label={l}
              value={i[k]}
              onChange={(v) => patch(k, v)}
              area
            />
          ))}
        </section>
        <div className="savebar">
          <Button onClick={cancel}>Cancel</Button>
          <Button primary disabled={busy || !i.title.trim()} type="submit">
            <Check size={17} /> {busy ? "Saving…" : "Save note"}
          </Button>
        </div>
      </form>
    </>
  );
}
function SettingsView({
  data,
  user,
  drafts,
  theme,
  changeTheme,
  refresh,
  notify,
  sync,
  clear,
}: {
  data: Data;
  user: User;
  drafts: Draft[];
  theme: string;
  changeTheme: (s: string) => void;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
  sync: () => void;
  clear: () => Promise<void>;
}) {
  const [busy, sb] = useState(false),
    [error, se] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const importFile = async (f: File) => {
    sb(true);
    se("");
    let count = 0;
    try {
      const raw = JSON.parse(await f.text());
      if (
        raw.format !== "fieldwork-v1" ||
        !Array.isArray(raw.records) ||
        !Array.isArray(raw.ideas)
      )
        throw new Error("Choose a Fieldwork JSON export.");
      if (
        !confirm(
          "Import " +
            raw.records.length +
            " records and " +
            raw.ideas.length +
            " notes as new copies? Existing research will not be overwritten.",
        )
      )
        return;
      const ids = new Map<string, string>(),
        pids = new Map<string, string>();
      const mapped = raw.records.map((item: unknown) => {
        const r = validateRecord(item);
        const id = uid();
        if (ids.has(r.id)) throw new Error("Duplicate business ID in backup.");
        ids.set(r.id, id);
        return {
          ...r,
          id,
          version: 0,
          points: r.points.map((p) => {
            const id = uid();
            if (pids.has(p.id))
              throw new Error("Duplicate point ID in backup.");
            pids.set(p.id, id);
            return { ...p, id };
          }),
        };
      });
      const ideaIds=new Map<string,string>();
      const mappedIdeas = raw.ideas.map((item: unknown) => {
        const i = validateIdea(item);
        const id=uid(); ideaIds.set(i.id,id);
        return {
          ...i,
          id,
          version: 0,
          businesses: i.businesses.flatMap((id) =>
            ids.has(id) ? [ids.get(id)!] : [],
          ),
          pointIds: i.pointIds.flatMap((id) =>
            pids.has(id) ? [pids.get(id)!] : [],
          ),
        };
      });
      if(raw.problems!==undefined&&!Array.isArray(raw.problems))throw new Error("Invalid problem cases in backup.");
      const mappedProblems=(raw.problems||[]).map((item:unknown)=>{const p=validateProblem(item);return {...p,id:uid(),version:0,businessIds:p.businessIds.flatMap(id=>ids.has(id)?[ids.get(id)!]:[]),pointIds:p.pointIds.flatMap(id=>pids.has(id)?[pids.get(id)!]:[]),ideaIds:p.ideaIds.flatMap(id=>ideaIds.has(id)?[ideaIds.get(id)!]:[])}});
      for (const r of mapped) {
        await api("records/" + r.id, "PUT", r);
        count++;
      }
      for (const n of mappedIdeas) {
        await api("ideas/" + n.id, "PUT", n);
        count++;
      }
      for(const p of mappedProblems){await api("problem-cases/"+p.id,"PUT",p);count++;}
      notify(count + " items imported.");
    } catch (e) {
      se(
        err(e) +
          (count
            ? " · " +
              count +
              " items imported before interruption. Do not reimport blindly."
            : ""),
      );
    } finally {
      sb(false);
      try {
        await refresh();
      } catch {}
      if (file.current) file.current.value = "";
    }
  };
  return (
    <>
      <div className="heading">
        <div>
          <h1>Settings</h1>
          <p>Workspace controls, data portability, and local storage.</p>
        </div>
      </div>
      <AISettings/>
      <section className="panel form-section">
        <h2>Appearance</h2>
        <div className="setting-row">
          <div>
            <strong>Theme</strong>
            <p>Choose a light or dark interface.</p>
          </div>
          <select
            value={theme}
            onChange={(e) => changeTheme(e.target.value)}
            aria-label="Theme"
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
      </section>
      <section className="panel form-section">
        <h2>Data & backup</h2>
        <div className="setting-row">
          <div>
            <strong>Export complete research</strong>
            <p>Download or copy all business research and brainstorming.</p>
          </div>
          <ExportMenu
            records={data.records}
            ideas={data.ideas}
            mode="all"
            notify={notify}
          />
        </div>
        <div className="setting-row">
          <div>
            <strong>Download backup</strong>
            <p>
              JSON containing shared research, problem cases and linked notes. Store it
              securely.
            </p>
          </div>
          <Button
            onClick={() =>
              download(
                "fieldwork-backup.json",
                backup(data),
                "application/json",
              )
            }
          >
            <Download size={16} /> Backup JSON
          </Button>
        </div>
        <div className="setting-row">
          <div>
            <strong>Import JSON backup</strong>
            <p>
              Import as new copies, with links remapped. Does not overwrite
              existing data.
            </p>
          </div>
          <input
            hidden
            type="file"
            accept=".json,application/json"
            ref={file}
            onChange={(e) => {
              if (e.target.files?.[0]) void importFile(e.target.files[0]);
            }}
          />
          <Button disabled={busy} onClick={() => file.current?.click()}>
            <Upload size={16} />
            {busy ? "Importing…" : "Import JSON"}
          </Button>
        </div>
        {error && <div className="form-error">{error}</div>}
      </section>
      <section className="panel form-section">
        <h2>Offline storage</h2>
        <div className="setting-row">
          <div>
            <strong>Local record drafts</strong>
            <p>
              {drafts.length} saved · {drafts.filter((d) => d.queued).length}{" "}
              pending sync
            </p>
          </div>
          <div className="button-group">
            <Button onClick={sync}>
              <RefreshCw size={16} /> Sync
            </Button>
            <Button danger onClick={() => void clear()}>
              Clear drafts
            </Button>
          </div>
        </div>
        <p className="muted">
          Drafts are stored on this browser. Only use trusted devices. Sign in
          online before entering research offline.
        </p>
      </section>
      <section className="panel form-section">
        <h2>Account</h2>
        <div className="setting-row">
          <div>
            <strong>{user.name}</strong>
            <p>{user.username} · Equal workspace permissions</p>
          </div>
          <ShieldCheck size={20} />
        </div>
      </section>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

function TagInput({
  initial,
  onChange,
}: {
  initial: string[];
  onChange: (tags: string[]) => void;
}) {
  const [value, setValue] = useState(initial.join(", "));
  return (
    <input
      className="tags-input"
      aria-label="Tags separated by commas"
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        onChange(
          e.target.value
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        );
      }}
      placeholder="Tags, separated by commas"
    />
  );
}
