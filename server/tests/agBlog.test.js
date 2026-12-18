const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const net = require("node:net");
const express = require("express");
const mongoose = require("mongoose");

const BlogPost = require("../models/BlogPost");
const agBlogRoutes = require("../routes/agBlogRoutes");
const blogRoutes = require("../routes/blogRoutes");

const TEST_TOKEN = "test-high-entropy-token-0123456789abcdef";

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

test("AutoGeneratic Blog API integration", async (t) => {
  const dbDir = fs.mkdtempSync(path.join(__dirname, ".tmp-ag-db-"));
  const mongoPort = await getFreePort();
  const mongod = spawn("mongod", ["--dbpath", dbDir, "--port", String(mongoPort), "--bind_ip", "127.0.0.1"], {
    stdio: "ignore",
  });

  let httpServer;
  let baseUrl;

  const prevToken = process.env.AG_BLOG_API_TOKEN;
  const prevPerms = process.env.AG_BLOG_API_PERMISSIONS;
  const prevPublicBase = process.env.AG_PUBLIC_BASE_URL;

  try {
    await waitForMongo(`mongodb://127.0.0.1:${mongoPort}/devinbook_test`);
    await BlogPost.syncIndexes();

    process.env.AG_BLOG_API_TOKEN = TEST_TOKEN;
    delete process.env.AG_BLOG_API_PERMISSIONS;
    process.env.AG_PUBLIC_BASE_URL = "https://devinbook.devinsol.com";

    const app = express();
    app.use("/ag", express.json({ limit: "2mb" }), agBlogRoutes);
    app.use("/api/blog", express.json(), blogRoutes);

    httpServer = http.createServer(app);
    await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const { port } = httpServer.address();
    baseUrl = `http://127.0.0.1:${port}`;

    await t.test("Auth & security checks", async () => {
      // Missing auth header -> 401
      const noAuth = await fetch(`${baseUrl}/ag/health`);
      assert.equal(noAuth.status, 401);

      // Invalid bearer format -> 401
      const badFormat = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Basic ${TEST_TOKEN}` },
      });
      assert.equal(badFormat.status, 401);

      // Wrong token -> 401
      const wrongToken = await fetch(`${baseUrl}/ag/blog`, {
        headers: { Authorization: "Bearer wrong-token" },
      });
      assert.equal(wrongToken.status, 401);

      // No permissive CORS header on /ag
      const corsCheck = await fetch(`${baseUrl}/ag/health`, {
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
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

    await t.test("Permission enforcement (read-only vs publish-only)", async () => {
      process.env.AG_BLOG_API_PERMISSIONS = "read";
      const h1 = await fetch(`${baseUrl}/ag/health`, {
        headers: { Authorization: `Bearer ${TEST_TOKEN}` },
      });
      assert.deepEqual(await h1.json(), { status: "ok", canRead: true, canPublish: false });

      const postBlocked = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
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

      process.env.AG_BLOG_API_PERMISSIONS = "publish";
      const getBlocked = await fetch(`${baseUrl}/ag/blog`, {
        headers: { Authorization: `Bearer ${TEST_TOKEN}` },
      });
      assert.equal(getBlocked.status, 403);

      delete process.env.AG_BLOG_API_PERMISSIONS;
    });

    await t.test("Validation on POST /ag/blog", async () => {
      const badPayload = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ externalId: "val-1", title: "No Content", status: "invalid" }),
      });
      assert.equal(badPayload.status, 422);

      const scriptOnly = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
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
      // 1. Draft post should NOT appear in public /api/blog
      const draftRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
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

      // 2. Published post with XSS vectors should be sanitized
      const pubRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          externalId: "ag-pub-1",
          title: "Smart Expense Habits",
          slug: "smart-expense-habits",
          excerpt: "Learn smart daily expense tracking.",
          featuredImage: "https://devinbook.devinsol.com/blogs/finance-mastery.png",
          categories: ["Personal Finance"],
          subcategories: ["Daily Tracking"],
          tags: ["budgeting", "devinbook"],
          author: { name: "DevinBook Editorial" },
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

      // 3. Idempotent retry returns HTTP 200 with same ID and no duplicate
      const retryRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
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

      // 4. Slug collision on different externalId adjusts slug and emits warning
      const slugCollisionRes = await fetch(`${baseUrl}/ag/blog`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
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
      // Insert a non-AutoGeneratic manual post to ensure /ag/blog excludes it
      await BlogPost.create({
        source: "manual",
        title: "Manual Non-AG Post",
        slug: "manual-non-ag-post",
        content: "<p>Manual</p>",
        status: "published",
        publishedAt: new Date(),
      });

      // Add 2 more AG posts so we have 5 total AG posts
      for (const idx of [3, 4]) {
        const res = await fetch(`${baseUrl}/ag/blog`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${TEST_TOKEN}`,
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
          headers: { Authorization: `Bearer ${TEST_TOKEN}` },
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

      // Invalid cursor -> 400
      const badCursor = await fetch(`${baseUrl}/ag/blog?cursor=not-a-valid-cursor`, {
        headers: { Authorization: `Bearer ${TEST_TOKEN}` },
      });
      assert.equal(badCursor.status, 400);

      // Invalid limit -> 400
      const badLimit = await fetch(`${baseUrl}/ag/blog?limit=0`, {
        headers: { Authorization: `Bearer ${TEST_TOKEN}` },
      });
      assert.equal(badLimit.status, 400);

      // Over-max limit clamps to <= 100 and succeeds
      const maxLimit = await fetch(`${baseUrl}/ag/blog?limit=250`, {
        headers: { Authorization: `Bearer ${TEST_TOKEN}` },
      });
      assert.equal(maxLimit.status, 200);
      const maxLimitJson = await maxLimit.json();
      assert.equal(maxLimitJson.items.length, 5);
    });
  } finally {
    if (prevToken === undefined) delete process.env.AG_BLOG_API_TOKEN;
    else process.env.AG_BLOG_API_TOKEN = prevToken;
    if (prevPerms === undefined) delete process.env.AG_BLOG_API_PERMISSIONS;
    else process.env.AG_BLOG_API_PERMISSIONS = prevPerms;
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
