"use strict";
/* Сервер сайту «Куди в кіно»: сторінки, акаунти, кошик і замовлення.
   Запуск: node server.js  (потрібен Node 24+, сторонні пакети не потрібні)
   Змінні середовища:
     PORT           порт, типово 8765
     HOST           адреса, типово 127.0.0.1 (сайт видно лише на цьому комп'ютері)
     SECURE_COOKIE  1, коли сайт працює через https
     DB_FILE        інший файл бази, типово db/kino.sqlite

   Відео фільмів лежать у папці video і мають назву з id фільму з data.js: video/dune.mp4 або video/dune.webm.
   Найнадійніший формат: MP4 з відео H.264 і звуком AAC. Перезапускати сервер після додавання не треба. */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { pipeline } = require("node:stream");
const { DatabaseSync } = require("node:sqlite");

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 30;
const VIDEO_DIR = path.join(__dirname, "video");
const VIDEO_TYPES = { ".mp4": "video/mp4", ".webm": "video/webm" };

/* Поки true: оплата тестова, а замість фільму без файлу відкривається video/demo.mp4.
   Якщо false: фільм без файлу купити не можна, а оплата чекає на підключення платіжного сервісу. */
const TEST_MODE = true;

/* Назовні віддаються лише ці файли: база й код сервера недоступні */
const FILES = {
  "/": ["index.html", "text/html"], "/index.html": ["index.html", "text/html"],
  "/css/style.css": ["css/style.css", "text/css"],
  "/data.js": ["data.js", "text/javascript"], "/shop.js": ["shop.js", "text/javascript"], "/app.js": ["app.js", "text/javascript"]
};
const HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://i.ytimg.com; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-cache"
};

/* Каталог і ціни беремо з того самого data.js, що й сторінка. Ціні з браузера сервер не довіряє. */
let shop = { time: 0 };
function loadShop() {
  const file = path.join(__dirname, "data.js"), time = fs.statSync(file).mtimeMs;
  if (time !== shop.time) {
    const data = vm.runInNewContext(fs.readFileSync(file, "utf8") + "\n;({ FILMS, TICKET, readItem, itemProblem, itemPrice, kyivNow })");
    shop = { ...data, time, films: new Map(data.FILMS.map(f => [f.id, f])) };
  }
  return shop;
}

class Fail extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const sha = s => crypto.createHash("sha256").update(s).digest("hex");

/* ---------- Паролі: у базі лише сіль і хеш scrypt ---------- */
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}
async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":").map(x => Buffer.from(x, "hex"));
  return crypto.timingSafeEqual(await scrypt(password, salt, 64), hash);
}

function openDb(file) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cart (user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, film TEXT NOT NULL, PRIMARY KEY (user, film));
    CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, total INTEGER NOT NULL, status TEXT NOT NULL, test INTEGER NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS items (orderId INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, film TEXT NOT NULL, title TEXT NOT NULL, price INTEGER NOT NULL, code TEXT, PRIMARY KEY (orderId, film));
    /* Місця в залі: until — до якого часу тримаємо бронь, NULL — продано. Одне місце двічі не записати. */
    CREATE TABLE IF NOT EXISTS seats (session TEXT NOT NULL, place TEXT NOT NULL, orderId INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, until INTEGER, PRIMARY KEY (session, place));
  `);
  /* База з попередньої версії сайту ще не мала коду квитка */
  if (!db.prepare("PRAGMA table_info(items)").all().some(c => c.name === "code")) db.exec("ALTER TABLE items ADD COLUMN code TEXT");
  return db;
}

function createServer({ dbFile = process.env.DB_FILE || path.join(__dirname, "db", "kino.sqlite"), videoDir = VIDEO_DIR, testMode = TEST_MODE, holdMs = 10 * 6e4 } = {}) {
  const db = openDb(dbFile);
  const q = sql => db.prepare(sql);
  const tx = fn => {
    db.exec("BEGIN IMMEDIATE");
    try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
  };
  const fakeHash = hashPassword(crypto.randomUUID());

  /* ---------- Обмеження спроб ---------- */
  const tries = new Map();
  function limit(key, max, minutes) {
    const now = Date.now();
    for (const [k, v] of tries) if (v.until < now) tries.delete(k);
    const t = tries.get(key) || { n: 0, until: now + minutes * 6e4 };
    if (t.n >= max) throw new Fail(429, "Забагато спроб. Спробуй ще раз за кілька хвилин.");
    t.n++; tries.set(key, t);
  }

  /* ---------- Сеанси ---------- */
  const cookie = (value, age) => `sid=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${process.env.SECURE_COOKIE === "1" ? "; Secure" : ""}`;
  const tokenOf = req => /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie || "")?.[1];
  function startSession(res, user) {
    const token = crypto.randomBytes(32).toString("base64url");
    q("DELETE FROM sessions WHERE expires < ?").run(Date.now());
    q("INSERT INTO sessions VALUES (?, ?, ?)").run(sha(token), user, Date.now() + SESSION_DAYS * 864e5);
    res.setHeader("Set-Cookie", cookie(token, SESSION_DAYS * 86400));
  }
  function userOf(req) {
    const t = tokenOf(req);
    return t && q("SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.expires > ?").get(sha(t), Date.now());
  }

  /* ---------- Кошик і покупки ---------- */
  /* Колонка film у cart та items містить товар: id фільму (онлайн) або квиток, див. readItem у data.js */
  const ownedBy = id => q("SELECT i.film FROM items i JOIN orders o ON o.id = i.orderId WHERE o.user = ? AND o.status = 'paid'").all(id).map(r => r.film).filter(k => !k.includes("|"));
  function canBuy(user) {
    const { itemProblem } = loadShop(), owned = new Set(ownedBy(user));
    return k => typeof k === "string" && !owned.has(k) && !itemProblem(k);
  }
  const cartOf = id => q("SELECT film FROM cart WHERE user = ? ORDER BY rowid").all(id).map(r => r.film).filter(canBuy(id));
  const view = user => ({ user: { name: user.name, email: user.email }, cart: cartOf(user.id), owned: ownedBy(user.id), videos: videos() });
  function putCart(user, films, keep) {
    if (!Array.isArray(films) || films.length > 200) throw new Fail(400, "Неправильний кошик.");
    const ok = canBuy(user.id);
    tx(() => {
      if (!keep) q("DELETE FROM cart WHERE user = ?").run(user.id);
      for (const f of films) if (ok(f)) q("INSERT OR IGNORE INTO cart VALUES (?, ?)").run(user.id, f);
    });
  }
  const orderView = o => ({ id: o.id, total: o.total, status: o.status, test: Boolean(o.test), created: o.created, items: q("SELECT film AS key, title, price, code FROM items WHERE orderId = ? ORDER BY rowid").all(o.id) });

  /* ---------- Місця на сеанс ---------- */
  const freeExpired = () => q("DELETE FROM seats WHERE until < ?").run(Date.now());
  const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; /* без схожих 0/O, 1/I/L */
  const ticketCode = () => Array.from({ length: 10 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");

  /* ---------- Відео ---------- */
  const videoOf = id => Object.keys(VIDEO_TYPES).map(ext => path.join(videoDir, id + ext)).find(f => fs.existsSync(f));
  const videos = () => [...loadShop().films.keys()].filter(videoOf);

  /* Відео отримує лише покупець і не раніше прем'єри. Частинами (Range), щоб працювало перемотування. */
  function sendVideo(req, res, user, id) {
    need(user);
    const { films, kyivNow } = loadShop(), film = films.get(id);
    if (!film) throw new Fail(404, "Немає такого фільму.");
    if (!ownedBy(user.id).includes(id)) throw new Fail(403, "Спершу купи цей фільм.");
    if (film.date > kyivNow().slice(0, 10)) throw new Fail(403, "Прем'єра цього фільму ще попереду.");
    const file = videoOf(id) || (testMode && videoOf("demo"));
    if (!file) throw new Fail(404, "Відео цього фільму ще не додано.");

    const { size } = fs.statSync(file);
    let start = 0, end = size - 1, status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (range && (range[1] || range[2])) {
      if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
      else start = Math.max(0, size - Number(range[2]));
      if (start > end) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
      status = 206;
      res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
    }
    res.writeHead(status, { "Content-Type": VIDEO_TYPES[path.extname(file)], "Content-Length": end - start + 1, "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-origin" });
    if (req.method === "HEAD" || !size) return res.end();
    pipeline(fs.createReadStream(file, { start, end }), res, () => { /* глядач закрив або перемотав відео */ });
  }

  /* ---------- API ---------- */
  const text = (v, max) => (typeof v === "string" && v.length <= max ? v : "");
  const routes = {
    "GET /api/me": ({ user }) => user ? view(user) : { user: null, videos: videos() },

    "POST /api/register": async ({ req, res, body }) => {
      const name = text(body.name, 80).trim(), email = text(body.email, 200).trim().toLowerCase(), password = text(body.password, 200);
      if (!name) throw new Fail(400, "Вкажи ім'я.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fail(400, "Перевір адресу пошти.");
      if (password.length < 8) throw new Fail(400, "Пароль має містити від 8 до 200 символів.");
      limit(`reg|${req.socket.remoteAddress}`, 20, 60);
      const hash = await hashPassword(password);
      const made = q("INSERT OR IGNORE INTO users (email, name, password, created) VALUES (?, ?, ?, ?)").run(email, name, hash, new Date().toISOString());
      if (!made.changes) throw new Fail(409, "Акаунт із такою поштою вже є. Увійди з паролем.");
      const user = { id: Number(made.lastInsertRowid), name, email };
      putCart(user, body.cart ?? [], true);
      startSession(res, user.id);
      return view(user);
    },

    "POST /api/login": async ({ req, res, body }) => {
      const email = text(body.email, 200).trim().toLowerCase(), key = `in|${req.socket.remoteAddress}|${email}`;
      limit(key, 10, 15);
      const user = q("SELECT * FROM users WHERE email = ?").get(email);
      /* Для невідомої пошти теж рахуємо хеш, щоб час відповіді її не видавав */
      const ok = await checkPassword(text(body.password, 200), user ? user.password : await fakeHash);
      if (!user || !ok) throw new Fail(401, "Неправильна пошта або пароль.");
      tries.delete(key);
      putCart(user, body.cart ?? [], true);
      startSession(res, user.id);
      return view(user);
    },

    "POST /api/logout": ({ req, res }) => {
      const t = tokenOf(req);
      if (t) q("DELETE FROM sessions WHERE token = ?").run(sha(t));
      res.setHeader("Set-Cookie", cookie("", 0));
      return { user: null };
    },

    "PUT /api/cart": ({ user, body }) => { need(user); putCart(user, body.cart); return view(user); },

    /* Зайняті місця. Бронь самого покупця не рахуємо: він може змінити вибір. */
    "GET /api/seats": ({ user, query }) => ({
      taken: q("SELECT s.place FROM seats s JOIN orders o ON o.id = s.orderId WHERE s.session = ? AND (s.until IS NULL OR (s.until >= ? AND o.user <> ?))")
        .all(query.get("session") || "", Date.now(), user ? user.id : 0).map(r => r.place)
    }),

    "GET /api/orders": ({ user }) => {
      need(user);
      return { orders: q("SELECT * FROM orders WHERE user = ? AND status = 'paid' ORDER BY id DESC").all(user.id).map(orderView) };
    },

    /* Замовлення з кошика. Суму рахує сервер; якщо ціна змінилася, покупець має побачити нову. */
    "POST /api/orders": ({ user, body }) => {
      need(user);
      const { films, TICKET, readItem, itemPrice } = loadShop();
      const items = cartOf(user.id).map(k => ({ ...readItem(k), title: films.get(readItem(k).film).title, price: itemPrice(k) }));
      if (!items.length) throw new Fail(400, "Кошик порожній.");
      const total = items.reduce((s, i) => s + i.price, 0), tickets = items.filter(i => i.hall);
      if (!testMode) {
        if (tickets.length) throw new Fail(409, "Продаж квитків ще не підключено: потрібні справжні сеанси від кінотеатру.");
        const missing = items.find(i => !videoOf(i.film));
        if (missing) throw new Fail(409, `Фільм «${missing.title}» ще не можна купити: відео не додано.`);
      }
      const perSession = new Map();
      for (const t of tickets) perSession.set(t.session, (perSession.get(t.session) || 0) + 1);
      if (Math.max(0, ...perSession.values()) > TICKET.max) throw new Fail(400, `На один сеанс можна купити до ${TICKET.max} місць.`);
      if (body.total !== total) throw new Fail(409, "Склад кошика або ціни змінилися. Онови сторінку й перевір суму.");
      return tx(() => {
        q("DELETE FROM orders WHERE user = ? AND status = 'new'").run(user.id);
        const id = Number(q("INSERT INTO orders (user, total, status, test, created) VALUES (?, ?, 'new', ?, ?)").run(user.id, total, testMode ? 1 : 0, new Date().toISOString()).lastInsertRowid);
        for (const i of items) q("INSERT INTO items (orderId, film, title, price) VALUES (?, ?, ?, ?)").run(id, i.key, i.title, i.price);
        /* Тримаємо місця, поки покупець платить */
        freeExpired();
        const until = Date.now() + holdMs;
        for (const t of tickets) {
          const held = q("INSERT OR IGNORE INTO seats VALUES (?, ?, ?, ?)").run(t.session, t.place, id, until);
          if (!held.changes) throw new Fail(409, `«${t.title}», ${t.time}: ряд ${t.row}, місце ${t.seat} уже зайняте. Прибери ці квитки з кошика й обери інші місця.`);
        }
        return { ...orderView(q("SELECT * FROM orders WHERE id = ?").get(id)), until: tickets.length ? until : null };
      });
    },

    /* ТЕСТОВА ОПЛАТА: гроші не списуються.
       Щоб приймати справжні платежі, тут треба створити рахунок у платіжного сервісу (LiqPay, WayForPay, monobank),
       а статус 'paid' ставити лише після його підписаного повідомлення про оплату, не за запитом із браузера. */
    "POST /api/pay": ({ user, body }) => {
      need(user);
      if (!testMode) throw new Fail(501, "Оплату ще не підключено.");
      return tx(() => {
        const id = Number.isSafeInteger(body.order) ? body.order : 0;
        const paid = q("UPDATE orders SET status = 'paid' WHERE id = ? AND user = ? AND status = 'new'").run(id, user.id);
        if (!paid.changes) throw new Fail(409, "Це замовлення вже оплачене або скасоване.");
        const { readItem } = loadShop();
        for (const { film } of q("SELECT film FROM items WHERE orderId = ?").all(id)) {
          const t = readItem(film);
          if (!t.hall) continue;
          const sold = q("UPDATE seats SET until = NULL WHERE session = ? AND place = ? AND orderId = ? AND until >= ?").run(t.session, t.place, id, Date.now());
          if (!sold.changes) throw new Fail(409, "Час бронювання місць минув. Повернися до кошика й оформи замовлення ще раз.");
          q("UPDATE items SET code = ? WHERE orderId = ? AND film = ?").run(ticketCode(), id, film);
        }
        q("DELETE FROM cart WHERE user = ? AND film IN (SELECT film FROM items WHERE orderId = ?)").run(user.id, id);
        return { order: orderView(q("SELECT * FROM orders WHERE id = ?").get(id)), ...view(user) };
      });
    }
  };
  function need(user) { if (!user) throw new Fail(401, "Спершу увійди в акаунт."); }

  async function readBody(req) {
    /* Запити, що щось змінюють, приймаємо лише зі сторінок самого сайту */
    const origin = req.headers.origin;
    if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.host)) throw new Fail(403, "Запит з іншого сайту відхилено.");
    if (!/^application\/json\b/.test(req.headers["content-type"] || "")) throw new Fail(415, "Очікується JSON.");
    let size = 0; const parts = [];
    for await (const c of req) { if ((size += c.length) > 20000) throw new Fail(413, "Завеликий запит."); parts.push(c); }
    let body;
    try { body = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { throw new Fail(400, "Пошкоджений запит."); }
    if (!body || typeof body !== "object") throw new Fail(400, "Пошкоджений запит.");
    return body;
  }

  const server = http.createServer(async (req, res) => {
    for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
    const [url, search] = req.url.split("?");
    const json = (status, data) => { res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(data)); };
    try {
      if (url.startsWith("/api/")) {
        const key = `${req.method} ${url}`;
        if (!Object.hasOwn(routes, key)) throw new Fail(404, "Немає такої адреси.");
        const body = req.method === "GET" ? {} : await readBody(req);
        return json(200, await routes[key]({ req, res, body, user: userOf(req), query: new URLSearchParams(search) }));
      }
      if (url.startsWith("/watch/") && ["GET", "HEAD"].includes(req.method)) return sendVideo(req, res, userOf(req), url.slice(7));
      if (!Object.hasOwn(FILES, url) || !["GET", "HEAD"].includes(req.method)) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Сторінки немає"); }
      const [file, type] = FILES[url];
      const data = await fs.promises.readFile(path.join(__dirname, file));
      res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      json(e instanceof Fail ? e.status : 500, { error: e instanceof Fail ? e.message : "Помилка сервера. Спробуй ще раз." });
    }
  });
  server.on("close", () => db.close());
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 8765, host = process.env.HOST || "127.0.0.1";
  createServer().listen(port, host, () => {
    console.log(`Сайт працює: http://localhost:${port}`);
    const ids = loadShop().films, files = fs.existsSync(VIDEO_DIR) ? fs.readdirSync(VIDEO_DIR) : [];
    const name = f => path.parse(f).name;
    console.log(`Фільмів із відео: ${new Set(files.filter(f => ids.has(name(f)) && VIDEO_TYPES[path.extname(f)]).map(name)).size} з ${ids.size}`);
    for (const f of files) if (name(f) !== "demo" && !(ids.has(name(f)) && VIDEO_TYPES[path.extname(f)])) console.log(`Файл video/${f} не використовується: назва має бути id фільму з data.js, а формат .mp4 або .webm`);
  });
}
module.exports = { createServer };
