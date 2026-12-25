import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes, pbkdf2Sync, randomUUID } from "node:crypto";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

test("Private Worker API with a real local D1 database", async (t) => {
  const users = Array.from({ length: 3 }, (_, i) => {
    const password = randomBytes(20).toString("base64url"),
      salt = randomBytes(16).toString("hex");
    return {
      password,
      username: "researcher" + (i + 1),
      name: "Test Researcher " + (i + 1),
      salt,
      hash: pbkdf2Sync(
        password,
        Buffer.from(salt, "hex"),
        20000,
        32,
        "sha256",
      ).toString("hex"),
    };
  });
  const bundled = await build({
    entryPoints: ["worker/index.ts"],
    bundle: true,
    format: "esm",
    target: "es2022",
    write: false,
  });
  const sharedPassword="test-only-long-workspace-password";
  const mockRequests=[];
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: bundled.outputFiles[0].text,
      compatibilityDate: "2026-12-22",
      d1Databases: ["DB"],
      outboundService: async req=>{
        const url=new URL(req.url);
        const auth=req.headers.get("authorization");
        mockRequests.push({url:req.url,auth});
        if(!["router.bynara.id","127.0.0.1"].includes(url.hostname))return Response.json({error:"unexpected host"},{status:400});
        if(url.pathname==="/v1/models")return Response.json({data:[{id:"glm-5.3-flash"},{id:"other-model"}]});
        const payload=await req.json();
        if(url.pathname!=="/v1/chat/completions"||!payload.messages)return Response.json({error:"unexpected request"},{status:400});
        return Response.json({choices:[{message:{content:"- Test summary only."}}]});
      },
      bindings: {
        WORKSPACE_PASSWORD:sharedPassword,
        LOCAL_PROFILES:"true",
        AI_MASTER_KEY:"test-master-key-at-least-32-characters",
        NARA_API_KEY:"sk-nry-test-shared-secret",
        NARA_MODEL:"glm-5.3-flash",
        ACCOUNTS: Buffer.from(
          JSON.stringify(users.map(({ password, ...rest }) => rest)),
        ).toString("base64"),
      },
    }),
  );
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB");
  const sql = (await Promise.all(["0001_initial.sql","0002_ai.sql","0003_problem_cases.sql"].map(f=>readFile("migrations/"+f,"utf8")))).join("\n");
  for (const statement of sql
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean)) {
    await db.prepare(statement).run();
  }
  const call = (path, method = "GET", payload, session, extra = {}) =>
    mf.dispatchFetch("http://localhost/api/" + path, {
      method,
      headers: {
        ...(payload !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
        ...(session ? { Cookie: session } : {}),
        ...extra,
      },
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    });
  assert.equal((await call("data")).status, 401);
  const remoteCall=(path,method="GET",payload)=>mf.dispatchFetch("https://fieldwork.example/api/"+path,{method,headers:payload?{"Content-Type":"application/json"}:{},body:payload?JSON.stringify(payload):undefined});
  assert.equal((await (await call("profiles")).json()).passwordRequired,false);
  assert.equal((await (await remoteCall("profiles")).json()).passwordRequired,true);
  const wrong = await remoteCall("login", "POST", {
    username: users[0].username,
    password: "wrong",
  });
  assert.equal(wrong.status, 401);
  const login = async (u) => {
    const r = await call("login", "POST", {
      username: u.username,
      password: "",
    });
    assert.equal(r.status, 200, await r.clone().text());
    const c = r.headers.get("set-cookie");
    assert.match(c, /HttpOnly/);
    assert.match(c, /SameSite=Strict/);
    return c.split(";")[0];
  };
  const a = await login(users[0]),
    b = await login(users[1]),
    c = await login(users[2]);
  assert.equal((await call("session", "GET", undefined, c)).status, 200);
  assert.equal(
    (
      await call(
        "login",
        "POST",
        { username: users[0].username, password: users[0].password },
        undefined,
        { Origin: "https://evil.example" },
      )
    ).status,
    403,
  );
  const record = {
    id: randomUUID(),
    name: "Test business",
    category: "Cafe",
    locality: "Test locality",
    visitDate: "2026-12-22",
    researcher: users[0].name,
    version: 0,
    fields: {
      products: "Tea",
      digital: "",
      practices: "",
      notes: "",
      custom: [{ label: "Detail", value: "Test" }],
    },
    points: [
      {
        id: randomUUID(),
        kind: "Problem",
        source: "Reported",
        text: "Manual ordering",
        tags: ["orders"],
      },
      {
        id: randomUUID(),
        kind: "Personal observation",
        source: "Observed",
        text: "Busy afternoon",
        tags: [],
      },
    ],
  };
  assert.equal(
    (await call("records/" + record.id, "PUT", { ...record, name: "" }, a))
      .status,
    400,
  );
  let res = await call("records/" + record.id, "PUT", record, a);
  assert.equal(res.status, 200, await res.clone().text());
  let data = await (await call("data", "GET", undefined, b)).json();
  assert.equal(data.records.length, 1);
  assert.equal(data.records[0].createdBy, "researcher1");
  assert.deepEqual(data.records[0].points, record.points);
  const updated = {
    ...data.records[0],
    name: "Updated business",
    points: [
      record.points[1],
      { ...record.points[0], text: "Manual orders updated" },
    ],
  };
  res = await call("records/" + record.id, "PUT", updated, b);
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal(
    (
      await call(
        "records/" + record.id,
        "PUT",
        { ...updated, name: "Stale update" },
        a,
      )
    ).status,
    409,
  );
  data = await (await call("data", "GET", undefined, a)).json();
  assert.equal(data.records[0].name, "Updated business");
  assert.equal(data.records[0].updatedBy, "researcher2");
  assert.deepEqual(data.records[0].points, updated.points);
  const idea = {
    id: randomUUID(),
    title: "Test idea",
    status: "New idea",
    problem: "Manual ordering",
    businesses: [record.id],
    pointIds: [record.points[0].id],
    ideas: "Test potential idea",
    solutions: "",
    questions: "",
    notes: "",
    externalNotes: "External summary",
    version: 0,
  };
  res = await call("ideas/" + idea.id, "PUT", idea, a);
  assert.equal(res.status, 200, await res.clone().text());
  data = await (await call("data", "GET", undefined, b)).json();
  assert.equal(data.ideas[0].pointIds[0], record.points[0].id);
  assert.equal(
    (
      await call(
        "ideas/" + idea.id,
        "PUT",
        { ...data.ideas[0], status: "Selected" },
        b,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(
        "ideas/" + idea.id,
        "PUT",
        { ...data.ideas[0], title: "Stale note" },
        a,
      )
    ).status,
    409,
  );

  // The original record stays intact; case links evidence rather than rewriting it.
  const second={...record,id:randomUUID(),name:"Second test shop",points:[{...record.points[0],id:randomUUID()}]};
  assert.equal((await call("records/"+second.id,"PUT",second,c)).status,200);
  const problem={id:randomUUID(),title:"Manual ordering",description:"Two reports",affected:"Staff",frequency:"Reported",workarounds:"Paper notes",notes:"",tags:["orders"],status:"Investigating",priority:"Unassigned",businessIds:[record.id,second.id],pointIds:[record.points[0].id,second.points[0].id],ideaIds:[idea.id],version:0};
  res=await call("problem-cases/"+problem.id,"PUT",problem,a);assert.equal(res.status,200,await res.clone().text());
  data=await (await call("data","GET",undefined,b)).json();
  assert.equal(data.problems.length,1);assert.equal(data.problems[0].createdBy,"researcher1");
  assert.equal((await call("problem-cases/"+problem.id,"PUT",{...data.problems[0],priority:"High"},b)).status,200);
  assert.equal((await call("problem-cases/"+problem.id,"PUT",{...data.problems[0],title:"Stale"},a)).status,409);
  assert.equal(mockRequests.length,0);
  assert.equal((await call("ai/config","PUT",{provider:"openai",model:"anything",key:"example-key"},a)).status,400);
  assert.equal((await call("ai/config","PUT",{provider:"nara",model:"glm-5.3-flash",key:"sk-nry-personal-test"},a)).status,200);
  assert.equal(mockRequests.length,0);
  const config=await (await call("ai/config","GET",undefined,a)).json();assert.equal(config.provider,"nara");assert.equal(config.secret,undefined);
  const stored=await db.prepare("SELECT secret FROM ai_config WHERE username=?").bind("researcher1").first();assert.ok(!stored.secret.includes("sk-nry-personal-test"));
  const modelList=await call("ai/models","POST",{},a);assert.equal(modelList.status,200,await modelList.clone().text());assert.deepEqual((await modelList.json()).models,["glm-5.3-flash"]);
  res=await call("ai/test","POST",{},a);assert.equal(res.status,200,await res.clone().text());
  res=await call("ai/generate","POST",{scope:"case",ids:[problem.id]},a);assert.equal(res.status,200,await res.clone().text());
  assert.equal(mockRequests.at(-1).auth,"Bearer sk-nry-personal-test");
  res=await call("ai/generate","POST",{scope:"problems",ids:[]},b);assert.equal(res.status,200,await res.clone().text());
  assert.equal(mockRequests.at(-1).auth,"Bearer sk-nry-test-shared-secret");
  assert.equal((await call("ai/config","PUT",{provider:"free",model:"auto",key:"freellmapi-test-key"},c)).status,200);
  res=await call("ai/test","POST",{},c);assert.equal(res.status,200,await res.clone().text());assert.equal(mockRequests.at(-1).url,"http://127.0.0.1:3001/v1/chat/completions");
  res=await call("ai/generate","POST",{scope:"selected",ids:[record.id]},a);assert.equal(res.status,200,await res.clone().text());
  res=await call("ai/generate","POST",{scope:"all",ids:[]},a);assert.equal(res.status,200,await res.clone().text());
  assert.equal((await call("ai/test","POST",{},a)).status,429);
  let summaries=await (await call("ai/summaries","GET",undefined,c)).json();assert.equal(summaries.length,4);
  assert.equal((await call("ai/summaries/"+summaries[0].id,"PUT",{version:summaries[0].version,text:"Edited summary"},b)).status,200);
  assert.equal((await call("ai/summaries/"+summaries[0].id,"DELETE",{version:summaries[0].version},b)).status,409);
  assert.equal((await call("ai/summaries/"+summaries[0].id,"DELETE",{version:summaries[0].version+1},b)).status,200);
  assert.equal((await call("problem-cases/"+problem.id+"?version=2","DELETE",undefined,b)).status,200);
  assert.equal((await call("records/"+second.id+"?version=1","DELETE",undefined,c)).status,200);
  assert.equal((await db.prepare("SELECT name FROM records WHERE id=?").bind(record.id).first()).name,"Updated business");
  assert.equal(
    (await call("records/" + record.id + "?version=1", "DELETE", undefined, a))
      .status,
    409,
  );
  assert.equal(
    (await call("records/" + record.id + "?version=2", "DELETE", undefined, c))
      .status,
    200,
  );
  assert.equal(
    (await db.prepare("SELECT count(*) AS n FROM points").first()).n,
    0,
  );
  assert.equal(
    (await call("ideas/" + idea.id + "?version=2", "DELETE", undefined, b))
      .status,
    200,
  );
  assert.equal((await call("logout", "POST", {}, a)).status, 200);
  assert.equal((await call("data", "GET", undefined, a)).status, 401);
  for (let i = 0; i < 11; i++)
    await remoteCall("login", "POST", {
      username: users[0].username,
      password: "wrong",
    });
  assert.equal(
    (
      await remoteCall("login", "POST", {
        username: users[0].username,
        password: "wrong",
      })
    ).status,
    429,
  );
});
