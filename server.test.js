"use strict";
/* Перевірка сервера: node --test   (база в пам'яті, справжню не чіпає) */
const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("./server.js");

const fs = require("node:fs"), os = require("node:os"), path = require("node:path");

let base, server;
const videoDir = fs.mkdtempSync(path.join(os.tmpdir(), "kino-"));
test.before(async () => {
  server = createServer({ dbFile: ":memory:", videoDir, testMode: true });
  fs.writeFileSync(path.join(videoDir, "debut.mp4"), "0123456789");
  fs.writeFileSync(path.join(videoDir, "demo.mp4"), "demo");
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.closeAllConnections(); server.close(); fs.rmSync(videoDir, { recursive: true }); });

/* Окремий «браузер» зі своїм cookie */
function client() {
  let sid = "";
  return async (method, url, body, headers = {}) => {
    const r = await fetch((headers.Base || base) + url, { method, headers: { ...(body && { "Content-Type": "application/json" }), ...(sid && { Cookie: sid }), ...headers }, body: body && JSON.stringify(body) });
    const set = r.headers.get("set-cookie");
    if (set) sid = set.split(";")[0];
    const raw = await r.text();
    let data = null; try { data = JSON.parse(raw); } catch { /* відео */ }
    return { status: r.status, set, raw, data, headers: r.headers };
  };
}
const person = n => ({ name: "Тест " + n, email: `${n}@example.com`, password: "test-password-" + n });

test("реєстрація переносить кошик гостя, вхід працює з будь-яким регістром пошти", async () => {
  const c = client();
  const r = await c("POST", "/api/register", { ...person("a"), cart: ["dune", "dune", "вигадка"] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.cart, ["dune"]);
  assert.match(r.set, /HttpOnly; SameSite=Lax/);
  await c("POST", "/api/logout", {});
  assert.equal((await c("GET", "/api/me")).data.user, null);
  const again = await c("POST", "/api/login", { email: "A@Example.com", password: person("a").password, cart: ["jumanji"] });
  assert.deepEqual(again.data.cart, ["dune", "jumanji"]);
});

test("погані дані реєстрації та входу відхиляються", async () => {
  const c = client();
  await c("POST", "/api/register", person("b"));
  assert.equal((await client()("POST", "/api/register", person("b"))).status, 409);
  assert.equal((await client()("POST", "/api/register", { ...person("c"), password: "коротк" })).status, 400);
  assert.equal((await client()("POST", "/api/register", { ...person("c"), email: "без-пошти" })).status, 400);
  const wrong = await client()("POST", "/api/login", { email: person("b").email, password: "не той" });
  const unknown = await client()("POST", "/api/login", { email: "nobody@example.com", password: "не той" });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.data, unknown.data);
});

test("після 10 невдалих спроб вхід тимчасово закрито", async () => {
  const c = client();
  for (let i = 0; i < 10; i++) assert.equal((await c("POST", "/api/login", { email: "brute@example.com", password: "x" })).status, 401);
  assert.equal((await c("POST", "/api/login", { email: "brute@example.com", password: "x" })).status, 429);
});

test("без входу не можна ні купити, ні побачити покупки", async () => {
  const c = client();
  for (const [m, u, b] of [["PUT", "/api/cart", { cart: ["dune"] }], ["POST", "/api/orders", { total: 0 }], ["POST", "/api/pay", { order: 1 }], ["GET", "/api/orders"]])
    assert.equal((await c(m, u, b)).status, 401);
});

test("покупка: сума з сервера, чуже замовлення недоступне, двічі не оплатити", async () => {
  const c = client(), other = client();
  await c("POST", "/api/register", { ...person("buyer"), cart: ["dune", "debut"] });
  await other("POST", "/api/register", person("other"));
  assert.equal((await c("POST", "/api/orders", { total: 1 })).status, 409);

  const { FILMS, priceOf } = require("node:vm").runInNewContext(require("node:fs").readFileSync(__dirname + "/data.js", "utf8") + ";({FILMS,priceOf})");
  const total = ["dune", "debut"].reduce((s, id) => s + priceOf(FILMS.find(f => f.id === id)), 0);
  const order = (await c("POST", "/api/orders", { total })).data;
  assert.equal(order.total, total);
  assert.deepEqual((await c("GET", "/api/orders")).data.orders, []);

  assert.equal((await other("POST", "/api/pay", { order: order.id })).status, 409);
  const paid = await c("POST", "/api/pay", { order: order.id });
  assert.equal(paid.status, 200);
  assert.deepEqual([paid.data.cart, paid.data.owned.sort()], [[], ["debut", "dune"]]);
  assert.equal((await c("POST", "/api/pay", { order: order.id })).status, 409);

  assert.deepEqual((await c("PUT", "/api/cart", { cart: ["dune", "jumanji"] })).data.cart, ["jumanji"]);
  assert.equal((await c("GET", "/api/orders")).data.orders.length, 1);
  assert.deepEqual((await other("GET", "/api/orders")).data.orders, []);
});

test("відео бачить лише покупець, після прем'єри й частинами", async () => {
  const c = client(), other = client();
  const { data } = await c("POST", "/api/register", { ...person("viewer"), cart: ["debut", "violent"] });
  assert.deepEqual(data.videos, ["debut"]);
  await other("POST", "/api/register", person("stranger"));
  assert.equal((await c("GET", "/watch/debut")).status, 403);
  const { FILMS, priceOf } = require("node:vm").runInNewContext(fs.readFileSync(__dirname + "/data.js", "utf8") + ";({FILMS,priceOf})");
  const late = FILMS.reduce((a, f) => f.date > a.date ? f : a);
  const films = ["debut", "violent", late.id];
  await c("PUT", "/api/cart", { cart: films });
  const order = (await c("POST", "/api/orders", { total: films.reduce((s, id) => s + priceOf(FILMS.find(f => f.id === id)), 0) })).data;
  await c("POST", "/api/pay", { order: order.id });

  const full = await c("GET", "/watch/debut");
  assert.deepEqual([full.status, full.raw, full.headers.get("content-type")], [200, "0123456789", "video/mp4"]);
  for (const [range, body, where] of [["bytes=2-4", "234", "2-4"], ["bytes=7-", "789", "7-9"], ["bytes=-3", "789", "7-9"], ["bytes=8-99", "89", "8-9"]]) {
    const r = await c("GET", "/watch/debut", undefined, { Range: range });
    assert.deepEqual([r.status, r.raw, r.headers.get("content-range")], [206, body, `bytes ${where}/10`]);
  }
  assert.equal((await c("GET", "/watch/debut", undefined, { Range: "bytes=10-" })).status, 416);
  assert.equal((await c("GET", "/watch/violent")).raw, "demo");
  if (late.date > new Date().toISOString().slice(0, 10)) assert.equal((await c("GET", "/watch/" + late.id)).status, 403);

  assert.equal((await other("GET", "/watch/debut")).status, 403);
  assert.equal((await client()("GET", "/watch/debut")).status, 401);
  for (const u of ["/watch/demo", "/watch/..%2fserver", "/video/debut.mp4"]) assert.equal((await c("GET", u)).status, 404);
});

const shopData = require("node:vm").runInNewContext(fs.readFileSync(__dirname + "/data.js", "utf8") + ";({FILMS,TICKET,ticketHalls,sessionDays,sessionTimes,hallKey,itemProblem,itemPrice})");
/* Доступний сеанс фільму: товар без місця */
function session(filmId) {
  const { FILMS, ticketHalls, sessionDays, sessionTimes, hallKey } = shopData, f = FILMS.find(x => x.id === filmId), h = ticketHalls(f)[0], d = sessionDays(f, h).at(-1);
  return [f.id, hallKey(h), d, sessionTimes(f, h, d)[0]].join("|");
}

test("товари: вигадані сеанси, місця й минулі дати не проходять", () => {
  const { itemProblem } = shopData, s = session("debut");
  assert.equal(itemProblem("debut"), "");
  assert.equal(itemProblem(`${s}|7-8`), "");
  for (const bad of [`${s}|8-1`, `${s}|1-9`, `${s}|0-1`, `${s}|01-1`, `${s}|1-1|x`, s, "debut|", s.replace(/\|pk.*?\|/, "|mx/Київ/ЦУМ|") + "|1-1", `${s}|1-1`.replace(/\d\d:\d\d/, "03:00")]) assert.notEqual(itemProblem(bad), "", bad);
  assert.notEqual(itemProblem(`${s}|1-1`, "2099-01-01 00:00"), "");
});

test("квиток: місце продається один раз, код видається лише після оплати", async () => {
  const a = client(), b = client(), s = session("debut"), price = shopData.TICKET.price;
  await a("POST", "/api/register", { ...person("seat-a"), cart: [`${s}|4-5`, `${s}|4-6`] });
  await b("POST", "/api/register", { ...person("seat-b"), cart: [`${s}|4-7`, `${s}|4-6`] });
  const seats = async c => (await c("GET", "/api/seats?session=" + encodeURIComponent(s))).data.taken.sort();

  const order = (await a("POST", "/api/orders", { total: 2 * price })).data;
  assert.ok(order.until > Date.now());
  assert.equal(order.items[0].code, null);
  assert.deepEqual([await seats(a), await seats(b)], [[], ["4-5", "4-6"]]);
  const clash = await b("POST", "/api/orders", { total: 2 * price });
  assert.equal(clash.status, 409);
  assert.match(clash.data.error, /ряд 4, місце 6/);
  assert.deepEqual(await seats(a), []); /* невдале замовлення не тримає й сусіднього місця 4-7 */

  const paid = await a("POST", "/api/pay", { order: order.id });
  assert.equal(paid.status, 200);
  assert.deepEqual([paid.data.cart, paid.data.owned], [[], []]); /* квиток не відкриває перегляд онлайн */
  const codes = paid.data.order.items.map(i => i.code);
  assert.ok(codes.every(c => /^[A-Z2-9]{10}$/.test(c)) && codes[0] !== codes[1]);
  assert.equal((await a("GET", "/watch/debut")).status, 403);
  assert.deepEqual(await seats(a), ["4-5", "4-6"]);

  await b("PUT", "/api/cart", { cart: [`${s}|4-7`, "debut"] }); /* квиток і онлайн в одному замовленні */
  const mixed = (await b("POST", "/api/orders", { total: price + shopData.itemPrice("debut") })).data;
  assert.deepEqual((await b("POST", "/api/pay", { order: mixed.id })).data.owned, ["debut"]);
  await b("PUT", "/api/cart", { cart: Array.from({ length: 7 }, (_, i) => `${s}|1-${i + 1}`) });
  assert.equal((await b("POST", "/api/orders", { total: 7 * price })).status, 400);
});

test("прострочену бронь не оплатити, а місце знову вільне", async () => {
  const quick = createServer({ dbFile: ":memory:", videoDir, testMode: true, holdMs: 30 });
  await new Promise(r => quick.listen(0, "127.0.0.1", r));
  const Base = `http://127.0.0.1:${quick.address().port}`, c = client(), other = client(), s = session("debut");
  try {
    await c("POST", "/api/register", { ...person("late"), cart: [`${s}|2-2`] }, { Base });
    await other("POST", "/api/register", { ...person("next"), cart: [`${s}|2-2`] }, { Base });
    const order = (await c("POST", "/api/orders", { total: shopData.TICKET.price }, { Base })).data;
    await new Promise(r => setTimeout(r, 60));
    assert.match((await c("POST", "/api/pay", { order: order.id }, { Base })).data.error, /Час бронювання/);
    assert.equal((await other("POST", "/api/orders", { total: shopData.TICKET.price }, { Base })).status, 200);
  } finally { quick.closeAllConnections(); quick.close(); }
});

test("поза тестовим режимом безкоштовно не купити", async () => {
  const live = createServer({ dbFile: ":memory:", videoDir, testMode: false });
  await new Promise(r => live.listen(0, "127.0.0.1", r));
  const Base = `http://127.0.0.1:${live.address().port}`, c = client();
  try {
    await c("POST", "/api/register", { ...person("live"), cart: ["violent"] }, { Base });
    assert.match((await c("POST", "/api/orders", { total: 199 }, { Base })).data.error, /відео не додано/);
    await c("PUT", "/api/cart", { cart: [session("violent") + "|1-1"] }, { Base });
    assert.match((await c("POST", "/api/orders", { total: 200 }, { Base })).data.error, /квитків ще не підключено/);
    assert.equal((await c("POST", "/api/pay", { order: 1 }, { Base })).status, 501);
  } finally { live.closeAllConnections(); live.close(); }
});

test("база, код сервера й чужі сайти не мають доступу", async () => {
  for (const u of ["/server.js", "/db/kino.sqlite", "/../server.js", "/%2e%2e/server.js", "/constructor"]) assert.equal((await fetch(base + u)).status, 404);
  assert.equal((await client()("POST", "/api/login", { email: "a", password: "b" }, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await fetch(base + "/api/logout", { method: "POST", body: "{}" })).status, 415);
  assert.equal((await fetch(base + "/")).status, 200);
});
