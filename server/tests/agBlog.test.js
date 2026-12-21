const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const net = require("node:net");
const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const BlogPost = require("../models/BlogPost");
const { createAgBlogRouter } = require("../routes/agBlogRoutes");
const blogRoutes = require("../routes/blogRoutes");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

async function waitForMongo(uri, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 1000 });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error("Timed out waiting for ephemeral mongod");
}

function signTestJwt(privateKey, overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: "autogeneratic",
    aud: "https://devinbook.devinsol.com",
    sub: "blog-automation",
    scope: ["blog:read", "blog:publish"],
    iat: now,
    exp: now + 3600,
    ...overrides,
  };
  return jwt.sign(payload, privateKey, { algorithm: "RS256" });
}

test("AutoGeneratic Blog API integration (RS256 JWT)", async (t) => {
  const dbDir = fs.mkdtempSync(path.join(__dirname, ".tmp-ag-db-"));
  const mongoPort = await getFreePort();
  const mongod = spawn("mongod", ["--dbpath", dbDir, "--port", String(mongoPort), "--bind_ip", "127.0.0.1"], {
    stdio: "ignore",
  });

  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const testPubPem = publicKey.export({ type: "spki", format: "pem" });
  const testPrivPem = privateKey.export({ type: "pkcs8", format: "pem" });

  const { privateKey: wrongPrivKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const wrongPrivPem = wrongPrivKey.export({ type: "pkcs8", format: "pem" });

  const validJwt = signTestJwt(testPrivPem);

  let httpServer;
  let baseUrl;
  const prevPublicBase = process.env.AG_PUBLIC_BASE_URL;

  try {
    await waitForMongo(`mongodb://127.0.0.1:${mongoPort}/devinbook_test`);
    await BlogPost.syncIndexes();

    process.env.AG_PUBLIC_BASE_URL = "https://devinbook.devinsol.com";

    const app = express();
    app.use("/ag", express.json({ limit: "2mb" }), createAgBlogRouter({ publicKey: testPubPem }));
    app.use("/api/blog", express.json(), blogRoutes);

    httpServer = http.createServer(app);
    await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const { port } = httpServer.address();
    baseUrl = `http://127.0.0.1:${port}`;

    await t.test("JWT auth & security checks", async () => {
      // Missing auth header -> 401
      const noAuth = await fetch(`${baseUrl}/ag/health`);
      assert.equal(noAuth.status, 401);

      // Invalid bearer format -> 401
      const badFormat = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Basic ${validJwt}` },
      });
      assert.equal(badFormat.status, 401);

      // Malformed / broken signature JWT -> 401
      const parts = validJwt.split(".");
      const tamperedJwt = `${parts[0]}.${parts[1]}.tampered_signature`;
      const brokenSig = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Bearer ${tamperedJwt}` },
      });
      assert.equal(brokenSig.status, 401);

      // Wrong signing key -> 401
      const wrongKeyJwt = signTestJwt(wrongPrivPem);
      const wrongKey = await fetch(`${baseUrl}/ag/blog`, {
        headers: { Authorization: `Bearer ${wrongKeyJwt}` },
      });
      assert.equal(wrongKey.status, 401);

      // Expired JWT -> 401
      const now = Math.floor(Date.now() / 1000);
      const expiredJwt = signTestJwt(testPrivPem, { iat: now - 7200, exp: now - 60 });
      const expired = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Bearer ${expiredJwt}` },
      });
      assert.equal(expired.status, 401);

      // Wrong audience -> 401
      const wrongAudJwt = signTestJwt(testPrivPem, { aud: "https://other.example" });
      const wrongAud = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Bearer ${wrongAudJwt}` },
      });
      assert.equal(wrongAud.status, 401);

      // Unsigned alg:none JWT -> 401
      const noneHeader = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
      const nonePayload = Buffer.from(
        JSON.stringify({
          iss: "autogeneratic",
          aud: "https://devinbook.devinsol.com",
          sub: "blog-automation",
          scope: ["blog:read", "blog:publish"],
          iat: now,
          exp: now + 3600,
        })
      ).toString("base64url");
      const noneRes = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Bearer ${noneHeader}.${nonePayload}.` },
      });
      assert.equal(noneRes.status, 401);

      // Valid JWT + no permissive CORS header on /ag
      const corsCheck = await fetch(`${baseUrl}/ag/health`, {
        headers: {
          Authorization: `Bearer ${validJwt}`,
          Origin: "https://evil.example",
        },
      });
      assert.equal(corsCheck.status, 200);
      assert.equal(corsCheck.headers.get("access-control-allow-origin"), null);

      const healthJson = await corsCheck.json();
      assert.deepEqual(healthJson, {
        status: "ok",
        canRead: true,
        canPublish: true,
      });
    });

    await t.test("Scope enforcement (blog:read vs blog:publish)", async () => {
      const readOnlyJwt = signTestJwt(testPrivPem, { scope: ["blog:read"] });
      const healthMissingPublish = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Bearer ${readOnlyJwt}` },
      });
      assert.equal(healthMissingPublish.status, 403);

      const readAllowed = await fetch(`${baseUrl}/ag/blog`, {
        headers: { Authorization: `Bearer ${readOnlyJwt}` },
      });
      assert.equal(readAllowed.status, 200);

      const postBlocked = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${readOnlyJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          externalId: "perm-check-1",
          title: "Blocked",
          content: "<p>Nope</p>",
          status: "draft",
        }),
      });
      assert.equal(postBlocked.status, 403);

      const publishOnlyJwt = signTestJwt(testPrivPem, { scope: ["blog:publish"] });
      const healthMissingRead = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Bearer ${publishOnlyJwt}` },
      });
      assert.equal(healthMissingRead.status, 403);

      const getBlocked = await fetch(`${baseUrl}/ag/blog`, {
        headers: { Authorization: `Bearer ${publishOnlyJwt}` },
      });
      assert.equal(getBlocked.status, 403);
    });

    await t.test("Validation on POST /ag/blog (422)", async () => {
      const badPayload = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ externalId: "val-1", title: "No Content", status: "invalid" }),
      });
      assert.equal(badPayload.status, 422);

      const scriptOnly = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          externalId: "val-2",
          title: "Script Only",
          content: "<script>alert(1)</script>",
          status: "draft",
        }),
      });
      assert.equal(scriptOnly.status, 422);
    });

    await t.test("Create draft & published post, sanitize HTML, and verify public visibility", async () => {
      const draftRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          externalId: "ag-draft-1",
          title: "Internal Draft Post",
          slug: "internal-draft-post",
          excerpt: "Draft excerpt",
          content: "<p>Draft body content</p>",
          status: "draft",
          categories: ["Finance"],
          subcategories: ["Testing"],
          tags: ["draft"],
          author: "AutoGeneratic Bot",
          seo: { title: "Draft SEO Title", description: "Draft SEO Desc", noindex: true },
        }),
      });
      assert.equal(draftRes.status, 201);
      const draftJson = await draftRes.json();
      assert.equal(draftJson.externalId, "ag-draft-1");
      assert.equal(draftJson.status, "draft");
      assert.equal(draftJson.url, "https://devinbook.devinsol.com/blog/internal-draft-post");

      const publicDraftCheck = await fetch(`${baseUrl}/api/blog/internal-draft-post`);
      assert.equal(publicDraftCheck.status, 404);

      const pubRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          externalId: "ag-pub-1",
          title: "Smart Expense Habits",
          slug: "smart-expense-habits",
          excerpt: "Learn smart daily expense tracking.",
          featuredImage: {
            url: "https://devinbook.devinsol.com/blogs/finance-mastery.png",
            alt: "Finance mastery cover",
          },
          categories: ["Personal Finance"],
          subcategories: ["Daily Tracking"],
          tags: ["budgeting", "devinbook"],
          author: "DevinBook Editorial",
          seo: {
            title: "Smart Expense Habits | DevinBook",
            description: "Guide to daily expense tracking.",
            focusKeywords: ["expense tracking", "budgeting"],
          },
          content:
            '<h2>Introduction</h2><p>Track daily expenses.</p><script>alert("xss")</script><img src="https://devinbook.devinsol.com/logo.svg" onerror="alert(1)" alt="logo" /><a href="javascript:alert(2)">bad</a><a href="https://devinbook.devinsol.com" target="_blank">DevinBook</a>',
          status: "publish",
        }),
      });
      assert.equal(pubRes.status, 201);
      const pubJson = await pubRes.json();
      assert.equal(pubJson.externalId, "ag-pub-1");
      assert.equal(pubJson.status, "published");
      assert.equal(pubJson.url, "https://devinbook.devinsol.com/blog/smart-expense-habits");
      assert.ok(Array.isArray(pubJson.warnings));
      assert.ok(pubJson.warnings.length >= 1);

      const publicGet = await fetch(`${baseUrl}/api/blog/smart-expense-habits`);
      assert.equal(publicGet.status, 200);
      const publicGetJson = await publicGet.json();
      assert.ok(publicGetJson.item.content.includes("<h2>Introduction</h2>"));
      assert.ok(!publicGetJson.item.content.includes("<script"));
      assert.ok(!publicGetJson.item.content.includes("onerror"));
      assert.ok(!publicGetJson.item.content.includes("javascript:"));
      assert.ok(publicGetJson.item.content.includes('rel="noopener noreferrer"'));
      assert.deepEqual(publicGetJson.item.seo.keywords, ["expense tracking", "budgeting"]);

      // Idempotent retry returns HTTP 200 with same ID and no duplicate
      const retryRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          externalId: "ag-pub-1",
          title: "Smart Expense Habits",
          content: "<p>Different retry body</p>",
          status: "publish",
        }),
      });
      assert.equal(retryRes.status, 200);
      const retryJson = await retryRes.json();
      assert.equal(retryJson.id, pubJson.id);
      assert.equal(retryJson.externalId, "ag-pub-1");
      assert.equal(retryJson.url, pubJson.url);

      const countSameExt = await BlogPost.countDocuments({ externalId: "ag-pub-1" });
      assert.equal(countSameExt, 1);

      // Slug collision on different externalId adjusts slug and emits warning
      const slugCollisionRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          externalId: "ag-pub-2",
          title: "Smart Expense Habits Part 2",
          slug: "smart-expense-habits",
          content: "<p>Part 2 content</p>",
          status: "publish",
        }),
      });
      assert.equal(slugCollisionRes.status, 201);
      const slugCollisionJson = await slugCollisionRes.json();
      assert.equal(slugCollisionJson.url, "https://devinbook.devinsol.com/blog/smart-expense-habits-2");
      assert.ok(slugCollisionJson.warnings.some((w) => w.includes("smart-expense-habits-2")));
    });

    await t.test("GET /ag/blog isolation and cursor pagination", async () => {
      await BlogPost.create({
        source: "manual",
        title: "Manual Non-AG Post",
        slug: "manual-non-ag-post",
        content: "<p>Manual</p>",
        status: "published",
        publishedAt: new Date(),
      });

      for (const idx of [3, 4]) {
        const res = await fetch(`${baseUrl}/ag/blog`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${validJwt}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            externalId: `ag-page-${idx}`,
            title: `Paginated Post ${idx}`,
            content: `<p>Body ${idx}</p>`,
            status: "publish",
          }),
        });
        assert.equal(res.status, 201);
      }

      const collected = [];
      let cursor = null;
      let pages = 0;

      do {
        const qs = new URLSearchParams({ limit: "2" });
        if (cursor) qs.set("cursor", cursor);
        const pageRes = await fetch(`${baseUrl}/ag/blog?${qs.toString()}`, {
          headers: { Authorization: `Bearer ${validJwt}` },
        });
        assert.equal(pageRes.status, 200);
        const pageJson = await pageRes.json();
        pages += 1;
        for (const item of pageJson.items) {
          assert.ok(item.id);
          assert.ok(item.externalId);
          assert.ok(item.title);
          assert.ok(item.slug);
          assert.ok(item.url);
          assert.ok(item.status === "published" || item.status === "draft");
          assert.notEqual(item.slug, "manual-non-ag-post");
          collected.push(item.externalId);
        }
        cursor = pageJson.nextCursor;
      } while (cursor);

      assert.equal(pages, 3);
      assert.equal(collected.length, 5);
      assert.equal(new Set(collected).size, 5);

      const badCursor = await fetch(`${baseUrl}/ag/blog?cursor=not-a-valid-cursor`, {
        headers: { Authorization: `Bearer ${validJwt}` },
      });
      assert.equal(badCursor.status, 400);

      const badLimit = await fetch(`${baseUrl}/ag/blog?limit=0`, {
        headers: { Authorization: `Bearer ${validJwt}` },
      });
      assert.equal(badLimit.status, 400);

      const maxLimit = await fetch(`${baseUrl}/ag/blog?limit=250`, {
        headers: { Authorization: `Bearer ${validJwt}` },
      });
      assert.equal(maxLimit.status, 200);
      const maxLimitJson = await maxLimit.json();
      assert.equal(maxLimitJson.items.length, 5);
    });
  } finally {
    if (prevPublicBase === undefined) delete process.env.AG_PUBLIC_BASE_URL;
    else process.env.AG_PUBLIC_BASE_URL = prevPublicBase;

    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await mongoose.disconnect().catch(() => {});
    if (mongod.exitCode === null) {
      const closed = new Promise((resolve) => mongod.once("close", resolve));
      mongod.kill();
      await Promise.race([closed, new Promise((r) => setTimeout(r, 5000))]);
    }
    try {
      fs.rmSync(dbDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      // Ignore Windows temp file lock cleanup errors
    }
  }
});
