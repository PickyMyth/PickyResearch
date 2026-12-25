import {problemRoutes,mapProblem} from "./problems";
import { ai } from "./ai";
import { HttpError, validateRecord, validateIdea } from "./validation";
import type { RecordData, IdeaData, Point } from "../src/model";
type Env = { DB: D1Database; ASSETS: Fetcher; ACCOUNTS: string; AI_MASTER_KEY?: string; GLM_API_KEY?: string; GLM_MODEL?: string; WORKSPACE_PASSWORD?: string; LOCAL_PROFILES?: string; NARA_API_KEY?: string; NARA_MODEL?: string; FREELLM_BASE_URL?: string };
type Account = { username: string; name: string; salt: string; hash: string };
type Row = {
  id: string;
  name: string;
  category: string;
  locality: string;
  visit_date: string;
  researcher: string;
  data: string;
  created_at: string;
  updated_at: string;
  version: number;
  created_by: string;
  updated_by: string;
};
type PRow = {
  id: string;
  record_id: string;
  kind: Point["kind"];
  source: Point["source"];
  text: string;
  tags: string;
  position: number;
};
type IRow = {
  id: string;
  title: string;
  status: IdeaData["status"];
  data: string;
  researcher: string;
  created_at: string;
  updated_at: string;
  version: number;
  created_by: string;
  updated_by: string;
};
const j = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      ...headers,
    },
  });
const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) =>
  Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
const unhex = (s: string) =>
  Uint8Array.from(s.match(/../g) || [], (v) => parseInt(v, 16));
const digest = async (s: string) =>
  hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
function accounts(env: Env): Account[] {
  try {
    const a = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(env.ACCOUNTS.trim()), (c) => c.charCodeAt(0)),
      ),
    );
    if (
      Array.isArray(a) &&
      a.length === 3 &&
      new Set(a.map((x) => x.username)).size === 3 &&
      a.every(
        (x) =>
          typeof x.username === "string" &&
          typeof x.name === "string" &&
          /^[a-f0-9]{32}$/.test(x.salt) &&
          /^[a-f0-9]{64}$/.test(x.hash),
      )
    )
      return a;
  } catch {}
  throw new HttpError(503, "Workspace accounts have not been configured.");
}
const cookie = (req: Request) =>
  req.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)field_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const secure = (req: Request) =>
  new URL(req.url).protocol === "https:" ? "; Secure" : "";
async function body(req: Request) {
  if (!req.headers.get("Content-Type")?.startsWith("application/json"))
    throw new HttpError(415, "Expected JSON.");
  if (Number(req.headers.get("Content-Length") || 0) > 1500000)
    throw new HttpError(413, "Request too large.");
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "Missing request.");
  let total = 0;
  const decoder = new TextDecoder();
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > 1500000) {
      await reader.cancel();
      throw new HttpError(413, "Request too large.");
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(text + decoder.decode());
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}
const localProfiles = (req: Request, env: Env) => env.LOCAL_PROFILES === "true" && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(req.url).hostname);
async function login(req: Request, env: Env) {
  const b = await body(req),
    username =
      typeof b?.username === "string" ? b.username.trim().toLowerCase() : "",
    password = typeof b?.password === "string" ? b.password : "";
  if (!username || username.length > 60 || password.length > 128)
    throw new HttpError(400, "Enter your username and password.");
  const now = Date.now(),
    bucket = await digest(req.headers.get("CF-Connecting-IP") || "local");
  if (!localProfiles(req,env)) {
  const limit = await env.DB.prepare(
    "INSERT INTO login_limits(bucket,window,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN window<=? THEN 1 ELSE count+1 END,window=CASE WHEN window<=? THEN excluded.window ELSE window END RETURNING count",
  )
    .bind(bucket, now, now - 600000, now - 600000)
    .first<{ count: number }>();
  if ((limit?.count || 0) > 12)
    throw new HttpError(429, "Too many attempts. Wait 10 minutes.");
  }
  const users = accounts(env),
    account = users.find((a) => a.username === username);
  if (!account) throw new HttpError(401, "Invalid profile.");
  if (!localProfiles(req, env)) {
    if (!env.WORKSPACE_PASSWORD || env.WORKSPACE_PASSWORD.length < 16) throw new HttpError(503, "Configure WORKSPACE_PASSWORD first.");
    const actual = await digest(password), expected = await digest(env.WORKSPACE_PASSWORD);
    let mismatch = 0;
    for (let i = 0; i < 64; i++) mismatch |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
    if (mismatch) throw new HttpError(401, "Invalid workspace password.");
  }
  const token = hex(crypto.getRandomValues(new Uint8Array(32))),
    expires = now + 7 * 86400000;
  const tokenHash = await digest(token);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires<=?").bind(now),
    env.DB.prepare("DELETE FROM login_limits WHERE window<?").bind(
      now - 86400000,
    ),
    env.DB.prepare("INSERT INTO sessions VALUES(?,?,?)").bind(
      tokenHash,
      username,
      expires,
    ),
  ]);
  return j({ user: { username, name: account.name } }, 200, {
    "Set-Cookie":
      "field_session=" +
      token +
      "; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800" +
      secure(req),
  });
}
async function auth(req: Request, env: Env) {
  const token = cookie(req);
  if (!token) throw new HttpError(401, "Sign in required.");
  const hash = await digest(token);
  const s = await env.DB.prepare(
    "SELECT username FROM sessions WHERE hash=? AND expires>?",
  )
    .bind(hash, Date.now())
    .first<{ username: string }>();
  const a = s && accounts(env).find((x) => x.username === s.username);
  if (!a) throw new HttpError(401, "Session expired. Sign in again.");
  return { username: a.username, name: a.name, hash };
}
function mapRecord(r: Row, points: Point[]): RecordData {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    locality: r.locality,
    visitDate: r.visit_date,
    researcher: r.researcher,
    fields: JSON.parse(r.data),
    points,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    version: r.version,
    createdBy: r.created_by,
    updatedBy: r.updated_by,
  };
}
function mapIdea(r: IRow): IdeaData {
  return {
    ...JSON.parse(r.data),
    id: r.id,
    title: r.title,
    status: r.status,
    researcher: r.researcher,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    version: r.version,
    createdBy: r.created_by,
    updatedBy: r.updated_by,
  };
}
async function data(env: Env) {
  const [rs, ps, is, cs] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM records ORDER BY updated_at DESC"),
    env.DB.prepare("SELECT * FROM points ORDER BY record_id,position"),
    env.DB.prepare("SELECT * FROM ideas ORDER BY updated_at DESC"),
    env.DB.prepare("SELECT * FROM problem_cases ORDER BY updated_at DESC"),
  ]);
  const groups = new Map<string, Point[]>();
  for (const p of ps.results as unknown as PRow[]) {
    const a = groups.get(p.record_id) || [];
    a.push({
      id: p.id,
      kind: p.kind,
      source: p.source,
      text: p.text,
      tags: JSON.parse(p.tags),
    });
    groups.set(p.record_id, a);
  }
  return j({
    records: (rs.results as unknown as Row[]).map((r) =>
      mapRecord(r, groups.get(r.id) || []),
    ),
    ideas: (is.results as unknown as IRow[]).map(mapIdea),
    problems: (cs.results as unknown as Parameters<typeof mapProblem>[0][]).map(mapProblem),
  });
}
async function saveRecord(
  req: Request,
  env: Env,
  user: { name: string; username: string },
  routeId: string,
) {
  const r = validateRecord(await body(req));
  if (r.id !== routeId) throw new HttpError(400, "Mismatched record ID.");
  const now = new Date().toISOString(),
    token = crypto.randomUUID(),
    d = env.DB;
  const researcher = r.researcher.trim() || user.name;
  const stmt =
    r.version === 0
      ? d
          .prepare(
            "INSERT INTO records(id,name,category,locality,visit_date,researcher,data,created_at,updated_at,version,write_token,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,1,?,?,?) ON CONFLICT(id) DO NOTHING",
          )
          .bind(
            r.id,
            r.name,
            r.category,
            r.locality,
            r.visitDate,
            researcher,
            JSON.stringify(r.fields),
            now,
            now,
            token,
            user.username,
            user.username,
          )
      : d
          .prepare(
            "UPDATE records SET name=?,category=?,locality=?,visit_date=?,researcher=?,data=?,updated_at=?,version=version+1,write_token=?,updated_by=? WHERE id=? AND version=?",
          )
          .bind(
            r.name,
            r.category,
            r.locality,
            r.visitDate,
            researcher,
            JSON.stringify(r.fields),
            now,
            token,
            user.username,
            r.id,
            r.version,
          );
  const result = await d.batch([
    stmt,
    d
      .prepare(
        "DELETE FROM points WHERE record_id=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND write_token=?)",
      )
      .bind(r.id, r.id, token),
    d
      .prepare(
        "INSERT INTO points(id,record_id,kind,source,text,tags,position) SELECT json_extract(value,'$.id'),?,json_extract(value,'$.kind'),json_extract(value,'$.source'),json_extract(value,'$.text'),json_extract(value,'$.tags'),CAST(key AS INTEGER) FROM json_each(?) WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND write_token=?)",
      )
      .bind(r.id, JSON.stringify(r.points), r.id, token),
  ]);
  if (!result[0].meta.changes)
    throw new HttpError(
      409,
      "This record changed on another device. Your draft is preserved.",
    );
  return j({ id: r.id, version: r.version + 1 });
}
async function saveIdea(
  req: Request,
  env: Env,
  user: { name: string; username: string },
  routeId: string,
) {
  const i = validateIdea(await body(req));
  if (i.id !== routeId) throw new HttpError(400, "Mismatched note ID.");
  const now = new Date().toISOString(),
    d = env.DB;
  const {
    id,
    title,
    status,
    version,
    researcher,
    createdAt,
    updatedAt,
    ...rest
  } = i;
  const result =
    version === 0
      ? await d
          .prepare(
            "INSERT INTO ideas(id,title,status,data,researcher,created_at,updated_at,version,created_by,updated_by) VALUES(?,?,?,?,?,?,?,1,?,?) ON CONFLICT(id) DO NOTHING",
          )
          .bind(
            id,
            title,
            status,
            JSON.stringify(rest),
            user.name,
            now,
            now,
            user.username,
            user.username,
          )
          .run()
      : await d
          .prepare(
            "UPDATE ideas SET title=?,status=?,data=?,updated_at=?,version=version+1,updated_by=? WHERE id=? AND version=?",
          )
          .bind(
            title,
            status,
            JSON.stringify(rest),
            now,
            user.username,
            id,
            version,
          )
          .run();
  if (!result.meta.changes)
    throw new HttpError(
      409,
      "This note changed on another device. Copy your edits before refreshing.",
    );
  return j({ id, version: version + 1 });
}
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url),
      p = url.pathname;
    if (!p.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      if (
        !["GET", "HEAD"].includes(req.method) &&
        req.headers.get("Origin") &&
        req.headers.get("Origin") !== url.origin
      )
        throw new HttpError(403, "Cross-origin request blocked.");
      if (p === "/api/profiles" && req.method === "GET") return j({profiles: accounts(env).map(({username,name},i)=>({username,name:localProfiles(req,env)?name:"Researcher "+(i+1)})), passwordRequired: !localProfiles(req,env)});
      if (p === "/api/login" && req.method === "POST")
        return await login(req, env);
      const user = await auth(req, env);
      if (p.startsWith("/api/problem-cases")) { const result=await problemRoutes(req,env.DB,user.username,()=>body(req)); const headers=new Headers(result.headers);headers.set("Cache-Control","no-store");return new Response(result.body,{status:result.status,headers}); }
      if(p.startsWith("/api/ai/")) { const result=await ai(req,env,user,()=>body(req),async()=> (await data(env)).json()); const headers=new Headers(result.headers); headers.set("Cache-Control","no-store"); return new Response(result.body,{status:result.status,headers}); }
      if (p === "/api/session" && req.method === "GET")
        return j({
          user: { username: user.username, name: user.name },
          researchers: accounts(env).map((a) => a.name),
        });
      if (p === "/api/logout" && req.method === "POST") {
        await env.DB.prepare("DELETE FROM sessions WHERE hash=?")
          .bind(user.hash)
          .run();
        return j({ ok: true }, 200, {
          "Set-Cookie":
            "field_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" +
            secure(req),
        });
      }
      if (p === "/api/data" && req.method === "GET") return await data(env);
      const m = p.match(/^\/api\/(records|ideas)\/([a-f0-9-]{36})$/i);
      if (m && req.method === "PUT")
        return m[1] === "records"
          ? await saveRecord(req, env, user, m[2])
          : await saveIdea(req, env, user, m[2]);
      if (m && req.method === "DELETE") {
        const version = Number(url.searchParams.get("version"));
        if (!Number.isSafeInteger(version) || version < 1)
          throw new HttpError(400, "Invalid version.");
        const result = await env.DB.prepare(
          "DELETE FROM " +
            (m[1] === "records" ? "records" : "ideas") +
            " WHERE id=? AND version=?",
        )
          .bind(m[2], version)
          .run();
        if (!result.meta.changes)
          throw new HttpError(
            409,
            "This item changed or was deleted. Refresh before trying again.",
          );
        return j({ ok: true });
      }
      throw new HttpError(404, "Not found.");
    } catch (e) {
      if (e instanceof HttpError) return j({ error: e.message }, e.status);
      console.error(e instanceof Error ? e.message : "Unknown error");
      return j(
        { error: "The workspace could not complete this request." },
        500,
      );
    }
  },
} satisfies ExportedHandler<Env>;
