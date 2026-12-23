import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { userInfo } from "node:os";
import pg from "pg";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { SignJWT } from "jose";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync } from "node:fs";
const dbUser = userInfo().username;
const testDbDir = `.qa/social-db-${process.pid}-${Date.now()}`;
mkdirSync(".qa", { recursive: true });
const binary =
  "node_modules/@embedded-postgres/" +
  process.platform +
  "-" +
  process.arch +
  "/native/bin/";
if (!existsSync(testDbDir + "/PG_VERSION")) {
  const init = spawnSync(
    binary + "initdb",
    ["-D", testDbDir, "--no-locale", "--encoding=UTF8", "--auth=trust"],
    { stdio: "inherit" }
  );
  if (init.status !== 0)
    throw Error("Could not initialize the isolated database.");
}
const env = {
  ...process.env,
  DATABASE_URL: `postgresql://${dbUser}@127.0.0.1:55434/wrong_test`,
  AUTH_SECRET: "isolated-test-secret-only-not-production",
  ADMIN_EMAIL: "qa_admin@example.test",
  PORT: "3100",
  WRONG_PUSH_ENABLED: "true",
  FIREBASE_SERVICE_ACCOUNT_JSON: "{}", // injected transport only; no external delivery

};
const children = [];
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env, stdio: "inherit" });
    p.on("exit", (code) =>
      code === 0 ? resolve() : reject(Error(cmd + " failed " + code))
    );
  });
}
const db = spawn(
  binary + "postgres",
  ["-D", testDbDir, "-p", "55434", "-k", "", "-h", "127.0.0.1"],
  { env, stdio: ["ignore", "ignore", "pipe"] }
);
children.push(db);
db.stderr.on("data", (b) => {
  if (/ERROR|FATAL/.test(String(b))) process.stderr.write(b);
});
let app, prisma, browser;
async function capture(page, options) {
  await page.evaluate(() => window.scrollTo(0,0));
  await page.waitForTimeout(100);
  return page.screenshot(options);
}
try {
  let admin;
  for(let attempt=0;attempt<100;attempt++){
    const candidate=new pg.Client({host:'127.0.0.1',port:55434,user:dbUser,database:'postgres'});
    try{await candidate.connect();admin=candidate;break;}catch(error){await candidate.end().catch(()=>{});if(db.exitCode!==null)throw Error('Isolated PostgreSQL exited before readiness.');if(attempt===99)throw error;await delay(100);}
  }
  if (
    !(await admin.query("SELECT 1 FROM pg_database WHERE datname='wrong_test'"))
      .rowCount
  )
    await admin.query("CREATE DATABASE wrong_test");
  await admin.end();
  await run("node", ["node_modules/prisma/build/index.js", "db", "push"]);
  prisma = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
  await prisma.user.deleteMany();
  await prisma.friendship.deleteMany();
  await prisma.playerBlock.deleteMany();
  await prisma.team.deleteMany();
  await prisma.socialNotification.deleteMany();
  await prisma.challenge.deleteMany();
  await prisma.rivalrySeries.deleteMany();
  await prisma.socialInvite.deleteMany();
  await prisma.socialPreference.deleteMany();
  const users = await Promise.all(
    ["qa_player_one", "qa_player_two", "qa_player_three", "qa_admin"].map(
      (username) =>
        prisma.user.create({
          data: {
            username,
            name: "PRIVATE NAME " + username,
            email: username + "@example.test",
            passwordHash: "unused",
            timezone: "America/New_York",
            playIntroStartedAt: new Date(),
          },
        })
    )
  );
  const cookie = async (u) =>
    "wrong_session=" +
    (await new SignJWT({ sub: u.id, v: u.sessionVersion??0 })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(env.AUTH_SECRET)));
  const cookies = await Promise.all(users.map(cookie));
  const q = await prisma.question.create({
    data: {
      text: "Will the next scheduled launch land its booster?",
      category: "Science",
      resolutionCriteria: "Official launch report",
      publishDate: new Date(Date.now() - 3600000),
      resolutionDate: new Date(Date.now() + 86400000),
      closesToPredictionsAt: new Date(Date.now() + 3600000),
    },
  });
  const prediction = await prisma.prediction.create({
    data: {
      userId: users[0].id,
      questionId: q.id,
      answer: "YES",
      confidence: 90,
    },
  });
  app = spawn(
    "node",
    ["node_modules/next/dist/bin/next", "start", "-p", "3100"],
    { env, stdio: ["ignore", "pipe", "pipe"] }
  );
  children.push(app);
  let appLog = "";
  for (const stream of [app.stdout, app.stderr])
    stream.on("data", (b) => {
      appLog += String(b);
      writeFileSync(".qa/app.log",appLog);
    });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch("http://127.0.0.1:3100/")).ok) break;
    } catch {}
    await delay(300);
  }
  const get = async (path, u = 0) => {
    const r = await fetch("http://127.0.0.1:3100" + path, {
      headers: { cookie: cookies[u] },
    });
    return { status: r.status, data: await r.json() };
  };
  const post = async (body, u = 0) => {
    const r = await fetch("http://127.0.0.1:3100/api/social", {
      method: "POST",
      headers: { cookie: cookies[u], "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: r.status, data: await r.json() };
  };
  const b = users[1].id,
    a = users[0].id;
  let checks = 0;
  const ok = (test) => {
    assert.ok(test);
    if(checks%10===0)console.log("Verified",checks,"checks");
    checks++;
  };
  ok((await get("/api/social?questionId=" + q.id, 1)).status === 403);
  const forged = await fetch("http://127.0.0.1:3100/api/social", {
    method: "POST",
    headers: {
      cookie: cookies[0],
      origin: "https://unrelated.test",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "request", target: b }),
  });
  ok(forged.status === 403);
  ok((await post({ action: "request", target: b })).status === 200);
  ok((await post({ action: "request", target: a }, 1)).status === 400);
  ok((await post({ action: "accept", target: a }, 1)).status === 200);
  ok((await get("/api/social?questionId=" + q.id)).data.calls.length === 0);
  ok(
    (await post({ action: "challenge", target: b, questionId: q.id }))
      .status === 200
  );
  ok(
    (await post({ action: "challenge", target: b, questionId: q.id }))
      .status === 200
  );
  ok((await prisma.challenge.count()) === 1);
  const challenge = await prisma.challenge.findFirst();
  ok(
    (await post({ action: "challenge-accept", target: a, id: challenge.id }, 1))
      .data.path ===
      "/play?question=" + q.id
  );
  const token = await get("/api/social", 0);
  ok(!JSON.stringify(token.data).includes("PRIVATE NAME"));
  ok(!JSON.stringify(token.data).includes("@example.test"));
  await prisma.prediction.create({
    data: { userId: b, questionId: q.id, answer: "NO", confidence: 60 },
  });
  ok(
    (await get("/api/social?questionId=" + q.id, 1)).data.calls[0].answer ===
      "YES"
  );
  ok((await post({ action: "block", target: b })).status === 200);
  ok((await get("/api/social?questionId=" + q.id, 1)).data.calls.length === 0);
  ok(
    (await post({ action: "challenge", target: a, questionId: q.id }, 1))
      .status === 403
  );
  ok((await post({ action: "block", target: a }, 1)).status === 200);
  ok((await post({ action: "unblock", target: b })).status === 200);
  ok((await post({ action: "request", target: b })).status === 403);
  ok((await post({ action: "unblock", target: a }, 1)).status === 200);
  ok((await post({ action: "request", target: b })).status === 200);
  ok((await post({ action: "accept", target: a }, 1)).status === 200);
  const invite = await post({ action: "invite" });
  ok(invite.status === 200);
  const inv = await prisma.socialInvite.findFirst();
  await post({ action: "revoke", target: inv.id });
  ok((await post({ action: "redeem", target: inv.token }, 2)).status === 410);
  const team = await post({
    action: "team-create",
    name: "Actual Receipts",
    emblem: "◆",
    size: 2,
  });
  ok(team.status === 200);
  const teamId = team.data.path.split("/").pop();
  const ti = await post({ action: "invite", kind: "TEAM", target: teamId });
  ok(ti.status === 200);
  const teamToken = ti.data.path.split("/").pop();
  ok((await post({ action: "redeem", target: teamToken }, 1)).status === 200);
  ok((await post({ action: "redeem", target: teamToken }, 2)).status === 400);
  ok((await prisma.teamMember.count({ where: { teamId } })) === 2);
  ok((await post({ action: "nudge", target: b, teamId })).status === 200);
  ok((await post({ action: "nudge", target: b, teamId })).status === 200);
  ok(
    (await prisma.socialNotification.count({
      where: { userId: b, key: { startsWith: "nudge:" } },
    })) === 1
  );
  ok((await post({ action: "preferences", nudges: false }, 1)).status === 200);
  ok((await post({ action: "nudge", target: b, teamId })).status === 400);
  ok((await post({ action: "series", target: b, bestOf: 3 })).status === 200);
  ok((await post({ action: "series", target: b, bestOf: 3 })).status === 400);
  const series = await prisma.rivalrySeries.findFirst();
  ok(
    (await post({ action: "series-accept", target: a, id: series.id }, 1))
      .status === 200
  );
  for (const path of [
    "/",
    "/friends",
    "/challenges",
    "/rivalries/" + b,
    "/teams/" + teamId,
    "/dashboard",
    "/leaderboards",
    "/leaderboards?scope=friends&view=race",
    "/leagues?mode=duos",
    "/notifications",
    "/about",
    "/faqs",
    "/how-to-play",
    "/support",
  ]) {
    const r = await fetch("http://127.0.0.1:3100" + path, {
      headers: { cookie: cookies[0] },
    });
    const text = await r.text();
    assert.equal(r.status, 200, path + " " + text.slice(0, 100));
    ok(!text.includes("PRIVATE NAME qa_player_two"));
  }
  // Actual prediction API: preserve cap and uniqueness under concurrent submissions.
  const more = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      prisma.question.create({
        data: {
          text: `Will test event ${i} occur tomorrow?`,
          category: "Sports",
          resolutionCriteria: "Test fixture only",
          publishDate: new Date(Date.now() - 60000),
          resolutionDate: new Date(Date.now() + 86400000),
          closesToPredictionsAt: new Date(Date.now() + 3600000),
        },
      })
    )
  );
  await prisma.prediction.createMany({
    data: more
      .slice(0, 9)
      .map((q) => ({
        userId: users[2].id,
        questionId: q.id,
        answer: "YES",
        confidence: 60,
      })),
  });
  const round = await fetch("http://127.0.0.1:3100/api/play/round", {
    method: "POST",
    headers: { cookie: cookies[2], "Content-Type": "application/json" },
    body: JSON.stringify({ questionIds: more.slice(9, 11).map((q) => q.id) }),
  });
  const { roundToken } = await round.json();
  const predict = async (questionId) => {
    const r = await fetch("http://127.0.0.1:3100/api/play/predict", {
      method: "POST",
      headers: { cookie: cookies[2], "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId,
        answer: "YES",
        confidence: 90,
        roundToken,
        questionStartedAt: Date.now(),
      }),
    });
    return { status: r.status, data: await r.json() };
  };
  const concurrent = await Promise.all(
    more.slice(9, 11).map((q) => predict(q.id))
  );
  ok(concurrent.filter((r) => r.status === 200).length === 1);
  ok(concurrent.filter((r) => r.status === 409).length === 1);
  ok(
    (await prisma.prediction.count({ where: { userId: users[2].id } })) === 10
  );
  const closed = await prisma.question.create({
    data: {
      text: "Will this closed event occur?",
      category: "Science",
      resolutionCriteria: "Fixture",
      publishDate: new Date(Date.now() - 86400000),
      resolutionDate: new Date(Date.now() - 1000),
      status: "RESOLVED",
      correctAnswer: "YES",
    },
  });
  const closedRound = await fetch("http://127.0.0.1:3100/api/play/round", {
    method: "POST",
    headers: { cookie: cookies[0], "Content-Type": "application/json" },
    body: JSON.stringify({ questionIds: [closed.id] }),
  });
  const closedToken = (await closedRound.json()).roundToken;
  const closedResponse = await fetch("http://127.0.0.1:3100/api/play/predict", {
    method: "POST",
    headers: { cookie: cookies[0], "Content-Type": "application/json" },
    body: JSON.stringify({
      questionId: closed.id,
      answer: "YES",
      confidence: 90,
      roundToken: closedToken,
    }),
  });
  ok(closedResponse.status === 409);
  const resolve = await fetch(
    "http://127.0.0.1:3100/api/admin/questions/" + q.id + "/resolve",
    {
      method: "POST",
      headers: { cookie: cookies[3], "Content-Type": "application/json" },
      body: JSON.stringify({ correctAnswer: "YES" }),
    }
  );
  ok(resolve.status === 200);
  const scored = await prisma.prediction.findMany({
    where: { questionId: q.id },
  });
  ok(scored.find((p) => p.userId === a).score === 90);
  ok(scored.find((p) => p.userId === b).score === -60);
  const resolveAgain = await fetch(
    "http://127.0.0.1:3100/api/admin/questions/" + q.id + "/resolve",
    {
      method: "POST",
      headers: { cookie: cookies[3], "Content-Type": "application/json" },
      body: JSON.stringify({ correctAnswer: "YES" }),
    }
  );
  ok(resolveAgain.status === 200);
  ok(
    (await prisma.socialNotification.count({
      where: { key: { startsWith: "resolved:" + q.id + ":" } },
    })) === 2
  );
  // Account deletion must clear social records and revoke the old cookie.
  const disposable = await prisma.user.create({
    data: {
      username: "qa_disposable",
      name: "Private Delete",
      email: "delete@example.test",
      passwordHash: "unused",
    },
  });
  const disposableCookie = await cookie(disposable);
  await prisma.socialPreference.create({
    data: { userId: disposable.id, thinking: true },
  });
  await prisma.playerHonor.create({
    data: {
      userId: disposable.id,
      key: "qa-only",
      title: "Fixture",
      description: "Isolated test only",
    },
  });
  await prisma.friendship.create({
    data: {
      a: [disposable.id, a].sort()[0],
      b: [disposable.id, a].sort()[1],
      requestedBy: disposable.id,
      status: "PENDING",
    },
  });
  const deleted = await fetch("http://127.0.0.1:3100/api/account/delete", {
    method: "POST",
    headers: { cookie: disposableCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ confirm: "DELETE" }),
  });
  ok(deleted.status === 200);
  ok((await prisma.user.count({ where: { id: disposable.id } })) === 0);
  ok(
    (await prisma.playerHonor.count({ where: { userId: disposable.id } })) === 0
  );
  ok(
    (await prisma.socialPreference.count({
      where: { userId: disposable.id },
    })) === 0
  );
  const logout = await fetch("http://127.0.0.1:3100/api/auth/logout", {
    method: "POST",
    headers: { cookie: cookies[2] },
    redirect: "manual",
  });
  ok(logout.status === 303);
  ok((await get("/api/social", 2)).status === 401);
  if (process.env.BROWSER_QA !== "0") {
    await prisma.playerHonor.createMany({
      data: Array.from({ length: 100 }, (_, i) => ({
        userId: a,
        key: "fixture-badge-" + i,
        title: "Fixture badge " + i,
        description: "Earned only as an isolated UI test fixture " + i,
      })),
    });
    const { chromium } = await import("@playwright/test");
    const { default: portable } = await import("@sparticuz/chromium");
    browser = await chromium.launch({
      executablePath: await portable.executablePath(),
      headless: true,
      args: portable.args,
    });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    await context.addCookies([
      {
        name: "wrong_session",
        value: cookies[0].split("=").slice(1).join("="),
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(90000);
    page.setDefaultTimeout(60000);
    let errors = [];
    page.on("pageerror", (e) => {errors.push(String(e));console.error("Browser exception",page.url(),String(e));});
    for (const path of [
      "/",
      "/friends",
      "/rivalries/" + b,
      "/teams/" + teamId,
      "/dashboard",
      "/leaderboards",
      "/leagues?mode=duos",
    ]) {
      console.log('Browser route',path);
      await page.goto("http://127.0.0.1:3100" + path,{waitUntil:"domcontentloaded"});
      try { await page.locator("main h1:visible,main h2:visible").first().waitFor({state:"visible",timeout:30000}); }
      catch(e){await capture(page,{path:'.qa/browser-failure.png',fullPage:true,animations:"disabled",timeout:60000});writeFileSync('.qa/browser-failure.html',await page.content());console.log('Failed page',page.url(),await page.locator('body').innerText());throw e;}
      ok(await page.getByText("Reality lost the connection.",{exact:true}).count()===0);
      await page.waitForTimeout(300);
      const dialog = page.getByRole("dialog");
      if(path==="/dashboard")await dialog.waitFor({state:"visible",timeout:30000});
      if (await dialog.isVisible())
        await dialog
          .getByRole("button", { name: "Continue", exact: true })
          .click();
      ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      );
      await capture(page,{
        path: ".qa/mobile-" + path.split("?")[0].replaceAll("/", "_") + ".png",
        fullPage: true, animations: "disabled", timeout: 60000,
      });
    }
    // Two legacy accounts cannot claim the same new public handle concurrently.
    const legacy=await Promise.all([0,1].map(i=>prisma.user.create({data:{email:`legacy${i}@example.test`,name:'PRIVATE LEGACY',passwordHash:'unused'}})));
    const claims=await Promise.all(legacy.map(async u=>fetch('http://127.0.0.1:3100/api/account/username',{method:'PUT',headers:{cookie:await cookie(u),'Content-Type':'application/json'},body:JSON.stringify({username:'same_public_handle'})})));
    ok(claims.filter(r=>r.status===200).length===1);ok(claims.filter(r=>r.status===409).length===1);
    // WG09–11: verify the actual onboarding controls, daily return, Boards and completion states.
    const newcomer=await prisma.user.create({data:{username:'qa_newcomer',email:'newcomer@example.test',name:'PRIVATE QA',passwordHash:'unused',timezone:'America/New_York'}});
    const newContext=await browser.newContext({viewport:{width:390,height:844}});
    await newContext.addCookies([{name:'wrong_session',value:(await cookie(newcomer)).split('=').slice(1).join('='),domain:'127.0.0.1',path:'/'}]);
    const practice=await newContext.newPage();
    practice.on("pageerror",e=>{errors.push(String(e));console.error("Practice exception",practice.url(),String(e));});
    practice.setDefaultNavigationTimeout(90000);
    practice.setDefaultTimeout(15000);
    await practice.goto('http://127.0.0.1:3100/play');
    ok(await practice.getByRole('heading',{name:'Make your call.',exact:true}).isVisible());
    await capture(practice,{path:'.qa/onboarding-1.png',fullPage:true,animations:"disabled",timeout:60000});
    await practice.getByRole('button',{name:'YES',exact:true}).click();
    await practice.getByRole('button',{name:'Back your confidence',exact:true}).click();
    await practice.getByRole('button',{name:'80% Bold',exact:true}).click();
    await capture(practice,{path:'.qa/onboarding-2.png',fullPage:true,animations:"disabled",timeout:60000});
    await practice.getByRole('button',{name:'Lock in practice call',exact:true}).click();
    ok(await practice.getByText('Illustrative result. No real Edge awarded.').isVisible());
    ok(await prisma.prediction.count({where:{userId:newcomer.id}})===0);
    await practice.getByRole('button',{name:'Intuition',exact:true}).click();
    await capture(practice,{path:'.qa/onboarding-3.png',fullPage:true,animations:"disabled",timeout:60000});
    await practice.getByRole('button',{name:'Make your calls',exact:true}).click();
    await practice.waitForURL('**/play/round');
    await practice.getByRole('button',{name:'YES',exact:true}).click();
    await practice.getByRole('button',{name:'80% Bold',exact:true}).click();
    await practice.getByRole('button',{name:'Lock It In',exact:true}).click();
    await practice.getByText('Your call',{exact:true}).waitFor({state:'visible',timeout:30000});
    ok(await practice.getByText('Your call',{exact:true}).isVisible());
    await capture(practice,{path:'.qa/reveal.png',fullPage:true,animations:'disabled',timeout:60000});
    await practice.getByRole('button',{name:'Research',exact:true}).click();
    await practice.getByRole('button',{name:'Continue',exact:true}).click();
    await practice.getByText('Reasoning saved.',{exact:true}).waitFor({state:'visible'});
    ok((await prisma.prediction.findFirst({where:{userId:newcomer.id},include:{reflection:true}})).reflection.reasoning.includes('research'));
    await practice.goto('http://127.0.0.1:3100/play');
    ok(await practice.getByRole('heading',{name:'You’re not done yet.',exact:true}).isVisible());
    await capture(practice,{path:'.qa/daily-entrance.png',fullPage:true,animations:"disabled",timeout:60000});
    for(const path of ['/leaderboards','/leaderboards?view=race','/leaderboards?scope=friends','/leaderboards?scope=category&category=Politics','/dashboard','/notifications','/rivalries','/challenges']){
      await practice.goto('http://127.0.0.1:3100'+path);
      ok(await practice.getByRole('navigation',{name:'Primary navigation'}).isVisible());
      ok(await practice.getByRole('navigation',{name:'Footer',exact:true}).count()===0);
      const width=await practice.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('main *')].map(e=>({tag:e.tagName,cls:e.className,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right})).filter(r=>r.right>innerWidth+1||r.left< -1)}));
      if(width.width>width.viewport){console.log('Overflow',path,JSON.stringify(width));await capture(practice,{path:'.qa/overflow.png',fullPage:true,animations:'disabled',timeout:60000});}
      ok(width.width<=width.viewport);
      await capture(practice,{path:'.qa/state-'+path.replaceAll(/[/?=]/g,'_')+'.png',fullPage:true,animations:"disabled",timeout:60000});
    }
    await practice.goto('http://127.0.0.1:3100/leaderboards?view=race');
    const point=practice.locator('circle[role=button]').first();if(await point.count()){await point.focus();ok((await practice.locator('.race-readout').innerText()).includes('Edge'));}
    await newContext.close();
    const completeContext=await browser.newContext({viewport:{width:390,height:844}});await completeContext.addCookies([{name:'wrong_session',value:(await cookie(await prisma.user.findUnique({where:{id:users[2].id}}))).split('=').slice(1).join('='),domain:'127.0.0.1',path:'/'}]);
    const done=await completeContext.newPage();await done.goto('http://127.0.0.1:3100/play/round');ok(await done.getByRole('heading',{name:'You’ve said your piece.',exact:true}).isVisible());await capture(done,{path:'.qa/daily-completion.png',fullPage:true,animations:"disabled",timeout:60000});await completeContext.close();
    await page.goto("http://127.0.0.1:3100/dashboard");
    const promotion = page.getByRole("dialog");
    if (await promotion.isVisible())
      await promotion
        .getByRole("button", { name: "Continue", exact: true })
        .click();
    await page.getByRole("button", { name: /^\+\d+$/ }).click();
    ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    );
    await page.goto("http://127.0.0.1:3100/rivalries/" + b);
    await page
      .getByRole("button", { name: "Share record", exact: true })
      .click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save PNG", exact: true }).click({noWaitAfter:true});
    const download = await downloadPromise;
    await download.saveAs(".qa/export-feed.png");
    await page
      .getByRole("button", { name: "Story · 9:16", exact: true })
      .click();
    const storyPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save PNG", exact: true }).click({noWaitAfter:true});
    await (await storyPromise).saveAs(".qa/export-story.png");
    assert.deepEqual(errors,[],"Browser pages must not raise uncaught exceptions");ok(!errors.length);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("http://127.0.0.1:3100/");
    await capture(page,{ path: ".qa/desktop-home.png", fullPage: true });
    await context.close(); // Keep mobile/accessibility and evidence runs isolated from background pages.
    // Release checks for app-wide tactile controls and compact navigation.
    const accessible=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await accessible.addCookies([{name:'wrong_session',value:cookies[0].split('=').slice(1).join('='),domain:'127.0.0.1',path:'/'}]);
    const controls=await accessible.newPage();controls.setDefaultTimeout(30000);controls.setDefaultNavigationTimeout(90000);
    controls.on('pageerror',e=>errors.push(String(e)));
    await controls.goto('http://127.0.0.1:3100/dashboard');
    const welcome=controls.getByRole('dialog');await welcome.waitFor({state:'visible',timeout:30000});await welcome.getByRole('button',{name:'Continue',exact:true}).tap();await welcome.waitFor({state:'hidden'});
    await controls.getByText('Participation and pending calls',{exact:true}).click();
    ok(await controls.locator('.streak-fire svg').evaluate(el=>getComputedStyle(el).animationName)==='none');
    await controls.getByRole('button',{name:'Open menu',exact:true}).tap();
    ok(await controls.getByRole('link',{name:'Privacy',exact:true}).isVisible());
    await controls.getByRole('button',{name:'Close menu',exact:true}).tap();
    await controls.goto('http://127.0.0.1:3100/dashboard/account');
    await controls.getByRole('heading',{name:'Account',exact:true}).waitFor({state:'visible'});
    const arm=controls.getByRole('button',{name:'Hold to open deletion options',exact:true});
    await arm.focus();await arm.press('Enter');
    ok(await controls.getByRole('button',{name:'Confirm opening deletion options',exact:true}).isVisible());
    ok(await controls.getByPlaceholder('DELETE',{exact:true}).count()===0);
    await controls.getByRole('button',{name:'Confirm opening deletion options',exact:true}).press('Enter');
    await controls.getByPlaceholder('DELETE',{exact:true}).waitFor({state:'visible'});
    ok(!(await controls.getByRole('button',{name:'Permanently delete my account',exact:true}).isEnabled()));
    await controls.getByRole('button',{name:'Cancel',exact:true}).tap();
    ok(await prisma.user.count({where:{id:a}})===1);
    for(const width of [320,390,768,1440]){
      await controls.setViewportSize({width,height:900});
      await controls.goto('http://127.0.0.1:3100/leaderboards');
      const nav=controls.getByRole('navigation',{name:'Primary navigation'});
      assert.deepEqual(await nav.locator('a').allTextContents(),['Home','Play','Boards','Leagues','You']);ok(true);
      ok(await controls.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      ok(await nav.isVisible());
      await controls.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      ok(await controls.getByText('How standings work',{exact:true}).isVisible());
      const lastControl=await controls.getByText('How standings work',{exact:true}).boundingBox();
      const bottomBar=await nav.boundingBox();ok(lastControl.y+lastControl.height<=bottomBar.y);
    }
    assert.deepEqual(errors,[],'Release controls must not raise browser exceptions');
    await accessible.close();
    // WG12–14: evidence fixtures are confined to this disposable wrong_test database.
    const identityUser=await prisma.user.create({data:{username:'qa_calibration',name:'PRIVATE EVIDENCE',email:'evidence@example.test',passwordHash:'unused',timezone:'America/New_York',playIntroStartedAt:new Date()}});
    const weekEnd=new Date();weekEnd.setUTCHours(0,0,0,0);weekEnd.setUTCDate(weekEnd.getUTCDate()-((weekEnd.getUTCDay()+6)%7));const settled=new Date(+weekEnd-3*86400000);
    for(const [confidence,n,correct] of [[60,15,8],[70,12,8],[80,11,7]])for(let i=0;i<n;i++){
      const q=await prisma.question.create({data:{text:`QA evidence ${confidence}-${i}`,category:'Sports',resolutionCriteria:'Isolated test fixture',publishDate:new Date(+settled-86400000),resolutionDate:settled,status:'RESOLVED',correctAnswer:i<correct?'YES':'NO'}});
      await prisma.prediction.create({data:{userId:identityUser.id,questionId:q.id,answer:'YES',confidence,score:i<correct?confidence:-confidence,createdAt:new Date(+settled-3600000),resolvedAt:settled,reflection:{create:{reasoning:['intuition'],text:'PRIVATE HISTORICAL NOTE MUST STAY STORED'}}}});
    }
    const evidenceContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});await evidenceContext.addCookies([{name:'wrong_session',value:(await cookie(identityUser)).split('=').slice(1).join('='),domain:'127.0.0.1',path:'/'}]);
    const evidencePage=await evidenceContext.newPage();evidencePage.setDefaultTimeout(30000);evidencePage.setDefaultNavigationTimeout(90000);evidencePage.on('pageerror',e=>errors.push(String(e)));
    await evidencePage.goto('http://127.0.0.1:3100/dashboard/calibration');
    ok(await evidencePage.getByText('Confidence got ahead of the evidence.',{exact:true}).isVisible());ok(await evidencePage.getByText('-16 pp',{exact:true}).isVisible());ok(await evidencePage.locator('.confidence-evidence-cards button').count()===4);
    await capture(evidencePage,{path:'.qa/calibration-80.png',fullPage:true,animations:'disabled',timeout:60000});
    await evidencePage.locator('.confidence-evidence-cards button').nth(1).click();ok((await evidencePage.locator('.calibration-detail').innerText()).includes('67% accuracy'));
    await evidencePage.locator('.confidence-evidence-cards button').nth(3).click();ok((await evidencePage.locator('.calibration-detail').innerText()).includes('No results'));
    await evidencePage.goto('http://127.0.0.1:3100/dashboard/resolved');ok(!(await evidencePage.locator('body').innerText()).includes('PRIVATE HISTORICAL NOTE'));ok(await prisma.predictionReflection.count({where:{prediction:{userId:identityUser.id},text:'PRIVATE HISTORICAL NOTE MUST STAY STORED'}})===38);
    await evidencePage.goto('http://127.0.0.1:3100/recap');ok(await evidencePage.getByRole('heading',{name:'Weekly Showdown.',exact:true}).isVisible());await capture(evidencePage,{path:'.qa/weekly-showdown.png',fullPage:true,animations:'disabled',timeout:60000});
    await evidencePage.getByRole('button',{name:'Share record',exact:true}).first().click();const studio=evidencePage.getByRole('dialog');ok(await studio.isVisible());
    await studio.getByLabel('Include my username').uncheck();ok(!(await studio.locator('svg.social-poster').textContent()).includes('qa_calibration'));
    await studio.getByLabel('Lime appearance',{exact:true}).click();ok(await studio.locator('svg.social-poster>rect').getAttribute('fill')==='#B8F000');
    ok(await studio.locator('svg.social-poster').evaluate(svg=>[...svg.querySelectorAll('text')].every(t=>{const b=t.getBBox();return b.x>=0&&b.x+b.width<=1080&&b.y>=0&&b.y+b.height<=1350;})));
    const [hiddenDownload]=await Promise.all([evidencePage.waitForEvent('download',{timeout:60000}),studio.getByRole('button',{name:'Save PNG',exact:true}).click({noWaitAfter:true})]);await hiddenDownload.saveAs('.qa/export-hidden-identity.png');ok(evidencePage.url().endsWith('/recap'));
    await studio.getByRole('button',{name:'Story · 9:16',exact:true}).click();ok(await studio.locator('svg.social-poster').getAttribute('viewBox')==='0 0 1080 1920');await capture(evidencePage,{path:'.qa/share-studio.png',fullPage:true,animations:'disabled',timeout:60000});
    for(const [file,width,height] of [['export-feed.png',1080,1350],['export-story.png',1080,1920],['export-hidden-identity.png',1080,1350]]){const data=readFileSync('.qa/'+file);ok(data.readUInt32BE(16)===width&&data.readUInt32BE(20)===height);}
    await studio.getByRole('button',{name:'Close preview',exact:true}).click();
    await evidencePage.goto('http://127.0.0.1:3100/distinctions');
    for(let tier=0;tier<6;tier++){await evidencePage.getByLabel('Competitive distinction',{exact:true}).selectOption(String(tier));await evidencePage.getByRole('button',{name:'Preview ceremony',exact:true}).click();const ceremony=evidencePage.getByRole('dialog');ok(await ceremony.getByText('Ceremony preview. No distinction awarded.',{exact:true}).isVisible());ok(await ceremony.evaluate((el,t)=>el.classList.contains('ceremony-'+t),tier));await capture(evidencePage,{path:'.qa/promotion-'+tier+'.png',fullPage:true,animations:'disabled',timeout:60000});await ceremony.getByRole('button',{name:'Continue',exact:true}).click();}
    // WG15 inbox ownership, auth return, settings and device registration.
    await evidencePage.goto('http://127.0.0.1:3100/notifications');
    await evidencePage.getByRole('heading',{name:'Inbox.',exact:true}).waitFor();
    await capture(evidencePage,{path:'.qa/inbox-empty.png',fullPage:true,animations:'disabled'});
    const noticeQuestion=await prisma.prediction.findFirstOrThrow({where:{userId:identityUser.id},select:{questionId:true}});
    const notice=await prisma.socialNotification.create({data:{userId:identityUser.id,key:'resolved:'+noticeQuestion.questionId+':'+identityUser.id,title:'Reality has spoken. · Your call just resolved. The receipts are in.',href:'/dashboard/resolved'}});
    await evidencePage.reload();await evidencePage.getByRole('link',{name:'View results: Reality has spoken.',exact:true}).waitFor();
    await capture(evidencePage,{path:'.qa/inbox-populated.png',fullPage:true,animations:'disabled'});
    await evidencePage.getByRole('link',{name:'View results: Reality has spoken.',exact:true}).click();ok(evidencePage.url().includes('/dashboard/resolved?question='+noticeQuestion.questionId));ok(!!(await prisma.socialNotification.findUniqueOrThrow({where:{id:notice.id}})).readAt);
    const withoutAuth=await fetch('http://127.0.0.1:3100/notifications/'+notice.id,{redirect:'manual'});ok(withoutAuth.status===303);ok(withoutAuth.headers.get('location').includes('/login?next='));
    const forbiddenNotice=await fetch('http://127.0.0.1:3100/notifications/'+notice.id,{headers:{cookie:cookies[1]},redirect:'manual'});ok(forbiddenNotice.status===404);
    const registerBody={token:'QA_ONLY_'+'a'.repeat(100)};
    const postDevice=await fetch('http://127.0.0.1:3100/api/notifications/devices',{method:'POST',headers:{cookie:await cookie(identityUser),'Content-Type':'application/json'},body:JSON.stringify(registerBody)});ok(postDevice.status===200);
    const crossDevice=await fetch('http://127.0.0.1:3100/api/notifications/devices',{method:'POST',headers:{cookie:await cookie(identityUser),'Content-Type':'application/json',Origin:'https://evil.test'},body:JSON.stringify(registerBody)});ok(crossDevice.status===403);
    const foreignDelete=await fetch('http://127.0.0.1:3100/api/notifications/devices',{method:'DELETE',headers:{cookie:cookies[1],'Content-Type':'application/json'},body:JSON.stringify(registerBody)});ok(foreignDelete.status===200);ok((await prisma.pushDevice.findUniqueOrThrow({where:{token:registerBody.token}})).enabled);
    const settingsResponse=await fetch('http://127.0.0.1:3100/api/notifications/settings',{method:'PATCH',headers:{cookie:await cookie(identityUser),'Content-Type':'application/json'},body:JSON.stringify({push:false,categories:['results']})});ok(settingsResponse.status===200);
    ok((await prisma.notificationSettings.findUniqueOrThrow({where:{userId:identityUser.id}})).push===false);
    // Five-player Squad HQ: complete and partial states use real fixture participation.
    const squadUsers=await Promise.all(Array.from({length:5},(_,i)=>prisma.user.create({data:{username:`qa_squad_${i}`,name:`PRIVATE QA SQUAD ${i}`,email:`squad${i}@example.test`,passwordHash:'unused',timezone:'America/New_York',playIntroStartedAt:new Date()}})));
    const squadSeason=new Date().toISOString().slice(0,7);
    const squad=await prisma.team.create({data:{name:'QA Five Minds',emblem:'shield',size:5,ownerId:squadUsers[0].id,members:{create:squadUsers.map(u=>({userId:u.id,season:squadSeason,division:'SQUAD'}))}}});
    const squadQuestions=await Promise.all(Array.from({length:10},(_,i)=>prisma.question.create({data:{text:`QA squad call ${i}`,category:'Science',resolutionCriteria:'Disposable QA fixture',publishDate:new Date(Date.now()-3600000),resolutionDate:new Date(Date.now()+86400000)}})));
    for(let i=0;i<5;i++)await prisma.prediction.createMany({data:squadQuestions.slice(0,i===4?6:10).map(q=>({userId:squadUsers[i].id,questionId:q.id,answer:'YES',confidence:70}))});
    await evidenceContext.addCookies([{name:'wrong_session',value:(await cookie(squadUsers[0])).split('=').slice(1).join('='),domain:'127.0.0.1',path:'/'}]);
    for(const width of [320,390,768]){
      await evidencePage.setViewportSize({width,height:844});await evidencePage.goto('http://127.0.0.1:3100/teams/'+squad.id);
      await evidencePage.getByRole('heading',{name:'Squad HQ.',exact:true}).waitFor({state:'visible'});
      ok(await evidencePage.locator('.squad-hq-screen').count()===1);ok(await evidencePage.locator('.ux-ring').count()===5);
      ok((await evidencePage.locator('main').innerText()).includes('4/5 complete'));ok(await evidencePage.getByRole('heading',{name:'Hostage situation.',exact:true}).isVisible());
      ok(await evidencePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await capture(evidencePage,{path:`.qa/squad-hq-${width}.png`,fullPage:true,animations:'disabled',timeout:60000});
    }
    await evidencePage.setViewportSize({width:390,height:844});
    for(const view of ['honors','intelligence','series','reveal']){
      await evidencePage.goto('http://127.0.0.1:3100/teams/'+squad.id+'?view='+view);
      ok(await evidencePage.getByText('Reality lost the connection.',{exact:true}).count()===0);
      ok(await evidencePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await capture(evidencePage,{path:`.qa/squad-${view}.png`,fullPage:true,animations:'disabled',timeout:60000});
    }
    const [friendA,friendB]=[squadUsers[0].id,users[1].id].sort();
    await prisma.friendship.create({data:{a:friendA,b:friendB,requestedBy:users[1].id,status:'ACCEPTED'}});
    const challengeQuestion=await prisma.question.create({data:{text:'QA incoming challenge',category:'Science',resolutionCriteria:'Disposable QA fixture',publishDate:new Date(Date.now()-3600000),resolutionDate:new Date(Date.now()+86400000)}});
    await prisma.prediction.create({data:{userId:users[1].id,questionId:challengeQuestion.id,answer:'YES',confidence:70}});
    const incomingCall=await prisma.challenge.create({data:{fromId:users[1].id,toId:squadUsers[0].id,questionId:challengeQuestion.id,expiresAt:new Date(Date.now()+3600000)}});
    await evidencePage.goto('http://127.0.0.1:3100/friends');
    ok(await evidencePage.locator('.friends-counts').count()===1);
    ok(await evidencePage.getByRole('heading',{name:'You’ve been called out.',exact:true}).isVisible());
    ok((await evidencePage.getByRole('link',{name:'Accept challenge',exact:true}).getAttribute('href')).includes(incomingCall.id));
    await capture(evidencePage,{path:'.qa/friends-active.png',fullPage:true,animations:'disabled',timeout:60000});
    await evidenceContext.close();assert.deepEqual(errors,[],'Identity, recap and exports must not raise browser exceptions');
    await browser.close();
  }
  await run("node",["--import","tsx","scripts/test-notification-delivery.ts"]);
  writeFileSync(".qa/integration.log", `PASS ${checks} integration checks\n`);
  console.log("PASS", checks, "integration checks");
  writeFileSync(".qa/app.log", appLog);
} catch (e) {
  if(browser)for(const context of browser.contexts())for(const page of context.pages()){if(!page.isClosed()){console.log('Failure context',page.url(),(await page.locator('body').innerText().catch(()=>'' )).slice(0,1800));await page.screenshot({path:'.qa/final-failure-'+Math.random().toString(36).slice(2,7)+'.png',fullPage:true,animations:'disabled',timeout:15000}).catch(()=>{});}}
  console.error(e);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (prisma) await prisma.$disconnect();
  for (const child of children.reverse()) child.kill("SIGTERM");
  await delay(500);
}
