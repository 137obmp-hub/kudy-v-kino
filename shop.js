"use strict";
/* Акаунт, кошик і покупка: перегляд онлайн або квиток на сеанс.
   Дані зберігає server.js; кошик гостя лежить у браузері до входу. Що таке «товар», описано в data.js (readItem). */
const Shop = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const film = id => FILMS.find(f => f.id === id);
  const money = n => `${n.toLocaleString("uk-UA")} грн`;
  const dialog = $("shop");
  const recall = k => { try { return localStorage.getItem("kino." + k); } catch { return null; } };

  const guest = {
    get() { try { const c = JSON.parse(recall("cart")); return Array.isArray(c) ? c.filter(k => !itemProblem(k)) : []; } catch { return []; } },
    set(c) { try { localStorage.setItem("kino.cart", JSON.stringify(c)); } catch { /* без сховища кошик живе до закриття сторінки */ } }
  };
  const me = { user: null, cart: guest.get(), owned: [], videos: [] };
  let buying = false, order = null, orders = [], pick = null, busy = false;

  async function api(method, url, body) {
    let r, data;
    try {
      r = await fetch(url, { method, headers: body && { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
      data = await r.json();
    } catch { throw new Error("Сервер сайту не відповідає. Запусти start.cmd і онови сторінку."); }
    if (!r.ok) {
      if (r.status === 401 && me.user) { signedOut(); show("auth"); }
      throw new Error(data.error || "Щось пішло не так.");
    }
    return data;
  }
  const signedIn = d => { Object.assign(me, { user: d.user, cart: d.cart, owned: d.owned, videos: d.videos }); paint(); };
  const signedOut = () => { Object.assign(me, { user: null, cart: guest.get(), owned: [] }); paint(); };

  async function setCart(cart) {
    if (me.user) return signedIn(await api("PUT", "/api/cart", { cart }));
    me.cart = cart; guest.set(cart); paint();
  }

  /* ---------- Дати й назви ---------- */
  const date = (ymd, opts = { day: "numeric", month: "long" }) => { const [y, m, d] = ymd.split("-"); return new Date(y, m - 1, d).toLocaleDateString("uk-UA", opts); };
  const released = id => film(id).date <= kyivNow().slice(0, 10);
  const starts = id => date(film(id).date);
  const owns = id => me.owned.includes(id);
  const hallOf = key => HALLS.find(h => hallKey(h) === key);
  const hallName = key => { const h = hallOf(key); return h ? `${NETS[h.net].name} ${h.name}` : key; };
  const hallPlace = key => { const h = hallOf(key); return h ? `${h.city}, ${h.addr}` : ""; };
  const cover = id => { const f = film(id); return f ? `<img src="https://i.ytimg.com/vi/${f.yt}/maxresdefault.jpg" alt="" style="object-position:${f.x}% 50%">` : "<span></span>"; };

  /* Місця на той самий сеанс показуємо одним рядком */
  function groups(items) {
    const map = new Map();
    for (const it of items) {
      const i = { ...readItem(it.key), ...it }, id = i.session || i.key;
      if (!map.has(id)) map.set(id, { ...i, id, price: 0, places: [] });
      const g = map.get(id);
      g.price += i.price;
      if (i.hall) g.places.push(i);
    }
    return [...map.values()];
  }
  function places(list) {
    const rows = new Map();
    for (const p of list) rows.set(p.row, [...(rows.get(p.row) || []), Number(p.seat)]);
    return [...rows].sort((a, b) => a[0] - b[0]).map(([r, s]) => `ряд ${r}, ${s.length > 1 ? "місця" : "місце"} ${s.sort((a, b) => a - b).join(", ")}`).join("; ");
  }
  const cartItems = () => me.cart.map(key => ({ key, title: film(readItem(key).film).title, price: itemPrice(key) }));
  const total = () => me.cart.reduce((s, k) => s + itemPrice(k), 0);
  const about = g => g.hall ? `Квиток: ${esc(hallName(g.hall))}<br>${date(g.date)}, ${g.time}, ${places(g.places)}`
    : `Перегляд онлайн${film(g.film) && !released(g.film) ? ` з ${starts(g.film)}` : ""}`;
  const line = (g, extra = "") => `<li>${cover(g.film)}<div><b>${esc(g.title)}</b><small>${about(g)}</small></div><span class="price">${money(g.price)}</span>${extra}</li>`;

  /* ---------- Кнопки на сторінці ---------- */
  const online = id => owns(id) ? (released(id) ? "Дивитися" : `Дивитися з ${starts(id)}`) : me.cart.includes(id) ? "У кошику" : `Купити за ${money(priceOf(film(id)))}`;
  const card = id => owns(id) && released(id) ? "Дивитися" : "Купити";
  const btn = f => `<button type="button" class="btn ghost" data-choose="${f.id}" aria-label="${card(f.id)}: ${esc(f.title)}">${card(f.id)}</button>`;
  function paint() {
    document.querySelectorAll("[data-buy]").forEach(b => { const id = b.dataset.buy; b.textContent = online(id); b.disabled = owns(id) && !released(id); });
    document.querySelectorAll("[data-choose]").forEach(b => { const id = b.dataset.choose; b.textContent = card(id); b.setAttribute("aria-label", `${card(id)}: ${film(id).title}`); });
    $("cartBtn").innerHTML = `Кошик${me.cart.length ? ` <b>${groups(cartItems()).length}</b>` : ""}`;
    $("userBtn").textContent = me.user ? me.user.name : "Увійти";
  }

  /* Два способи подивитися фільм */
  function options(f) {
    const open = ticketHalls(f).some(h => sessionDays(f, h).length);
    return `<div class="ways">
      <section><h4>Онлайн на цьому сайті</h4><p>${released(f.id) ? "Доступ одразу після оплати." : `Перегляд відкриється ${starts(f.id)}, у день прем'єри.`}</p>
        <button type="button" class="btn" data-buy="${f.id}"${owns(f.id) && !released(f.id) ? " disabled" : ""}>${online(f.id)}</button></section>
      <section><h4>Квиток у кінотеатр</h4>${open
        ? `<p>Обери зал, сеанс і місця. ${money(TICKET.price)} за місце.</p><button type="button" class="btn" data-seats="${f.id}">Обрати сеанс</button>`
        : `<p>Продаж квитків відкриється за ${TICKET.ahead} днів до прем'єри. Вона ${starts(f.id)}.</p>`}</section>
    </div>`;
  }

  /* ---------- Вибір сеансу й місць ---------- */
  const citiesOf = f => [...new Set(ticketHalls(f).map(h => h.city))];
  function openSeats(id) {
    const f = film(id), halls = ticketHalls(f), city = recall("city");
    const hall = halls.find(h => hallKey(h) === recall("hall")) || halls.find(h => h.city === city) || halls[0];
    pick = { f, hall, seats: new Set(), taken: [] };
    return setSession();
  }
  /* Після зміни кінотеатру, дня чи часу підбираємо доступний сеанс і питаємо зайняті місця */
  async function setSession(focus) {
    const p = pick, days = sessionDays(p.f, p.hall);
    if (!days.includes(p.date)) p.date = days[0];
    const times = p.date ? sessionTimes(p.f, p.hall, p.date) : [];
    if (!times.includes(p.time)) p.time = times[0];
    if (!p.time) throw new Error("У цьому кінотеатрі зараз немає сеансів.");
    p.session = [p.f.id, hallKey(p.hall), p.date, p.time].join("|");
    const { taken } = await api("GET", "/api/seats?session=" + encodeURIComponent(p.session));
    if (pick !== p) return;
    p.taken = taken;
    p.seats = new Set(me.cart.map(readItem).filter(i => i.session === p.session && !taken.includes(i.place)).map(i => i.place));
    show("seats");
    if (focus) $("shopBody").querySelector(focus)?.focus();
  }
  function paintSeats() {
    const n = pick.seats.size;
    $("shopBody").querySelectorAll("[data-seat]").forEach(b => b.setAttribute("aria-pressed", pick.seats.has(b.dataset.seat)));
    $("seatSum").innerHTML = n ? `<span>${places([...pick.seats].map(x => readItem(`${pick.session}|${x}`)))}</span><b>${money(n * TICKET.price)}</b>` : `<span>Обери на схемі до ${TICKET.max} місць</span>`;
    $("shopBody").querySelector("[data-addseats]").disabled = !n;
  }

  /* ---------- Вигляди вікна ---------- */
  const steps = n => `<ol class="steps">${["Кошик", "Вхід", "Оплата", "Готово"].map((s, i) => `<li${i === n ? ' aria-current="step"' : i < n ? ' class="past"' : ""}>${s}</li>`).join("")}</ol>`;
  const error = `<p class="error" id="shopError" role="alert"></p>`;
  const opt = (value, text, on) => `<option value="${esc(value)}"${on ? " selected" : ""}>${esc(text)}</option>`;

  /* Чесно попереджаємо до оплати, що саме отримає покупець */
  function notes() {
    const items = me.cart.map(readItem), empty = items.filter(i => !i.hall && released(i.film) && !me.videos.includes(i.film));
    return [
      empty.length && `Відео ще не додано: ${empty.map(i => `«${esc(film(i.film).title)}»`).join(", ")}. Замість фільму відкриється демонстраційний ролик.`,
      items.some(i => i.hall) && "Квитки тестові: вони не дають права на вхід у кінотеатр."
    ].filter(Boolean).map(t => `<p class="testnote">${t}</p>`).join("");
  }
  const result = (g, o) => `<li>${cover(g.film)}<div><b>${esc(g.title)}</b><small>${about(g)}<br>${money(g.price)}${g.hall && `${g.date} ${g.time}` < kyivNow() ? ", сеанс уже минув" : ""}</small></div>
    ${g.hall ? `<button type="button" class="btn" data-ticket="${o.id}" data-session="${esc(g.id)}">${g.places.length > 1 ? "Квитки" : "Квиток"}</button>`
      : film(g.film) && released(g.film) ? `<button type="button" class="btn" data-watch="${g.film}" aria-label="Дивитися: ${esc(g.title)}">Дивитися</button>` : ""}</li>`;

  const views = {
    choose: id => `<h2 id="shopTitle">${esc(film(id).title)}</h2><p>Як дивитимешся?</p>${options(film(id))}${error}`,

    seats: () => {
      const { f, hall, date: day, time } = pick;
      return `<h2 id="shopTitle">Квиток: ${esc(f.title)}</h2>
        <div class="pickers">
          <label>Місто<select id="pickCity">${citiesOf(f).map(c => opt(c, c, c === hall.city)).join("")}</select></label>
          <label>Кінотеатр<select id="pickHall">${ticketHalls(f).filter(h => h.city === hall.city).map(h => opt(hallKey(h), `${NETS[h.net].name} ${h.name}`, h === hall)).join("")}</select></label>
        </div>
        <div class="chips" role="group" aria-label="День">${sessionDays(f, hall).map(d => `<button type="button" data-day="${d}" aria-pressed="${d === day}">${date(d, { weekday: "short", day: "numeric", month: "short" })}</button>`).join("")}</div>
        <div class="chips" role="group" aria-label="Час">${sessionTimes(f, hall, day).map(t => `<button type="button" data-time="${t}" aria-pressed="${t === time}">${t}</button>`).join("")}</div>
        <div class="seatmap"><p>Екран</p>${Array.from({ length: TICKET.rows }, (_, r) => `<div><span>${r + 1}</span>${Array.from({ length: TICKET.seats }, (_, s) => {
          const id = `${r + 1}-${s + 1}`, gone = pick.taken.includes(id);
          return `<button type="button" data-seat="${id}" aria-pressed="false" aria-label="Ряд ${r + 1}, місце ${s + 1}${gone ? ", зайняте" : ""}"${gone ? " disabled" : ""}>${gone ? "×" : s + 1}</button>`;
        }).join("")}</div>`).join("")}</div>
        <p class="sum" id="seatSum" aria-live="polite"></p>${error}
        <button type="button" class="btn wide" data-addseats>Додати в кошик</button>
        <p class="testnote">Розклад і місця умовні, квиток буде тестовий. Справжній квиток можна купити <a href="${esc(NETS[hall.net].film(f.at[hall.net], hall))}" target="_blank" rel="noopener">на сайті кінотеатру ↗</a></p>`;
    },

    cart: () => me.cart.length
      ? `${steps(0)}<h2 id="shopTitle">Кошик</h2><ul class="lines">${groups(cartItems()).map(g => line(g, `<button type="button" class="remove" data-remove="${esc(g.id)}" aria-label="Прибрати ${esc(g.title)}">×</button>`)).join("")}</ul>
        <p class="sum"><span>Разом</span><b>${money(total())}</b></p>${notes()}${error}
        <button type="button" class="btn wide" data-checkout>${me.user ? "Перейти до оплати" : "Увійти й оплатити"}</button>`
      : `<h2 id="shopTitle">Кошик порожній</h2><p>Натисни «Купити» під фільмом і обери перегляд онлайн або квиток у кінотеатр.</p>${error}<button type="button" class="btn" data-shopclose>До фільмів</button>`,

    auth: (mode = "login") => {
      const reg = mode === "register";
      return `${buying ? steps(1) : ""}<h2 id="shopTitle">${reg ? "Новий акаунт" : "Вхід"}</h2>
        ${buying ? "<p>Щоб купити, потрібен акаунт. Кошик збережеться.</p>" : ""}
        <form id="authForm" data-mode="${mode}" novalidate>
          ${reg ? `<label for="fName">Ім'я</label><input id="fName" name="name" autocomplete="name" maxlength="80" required>` : ""}
          <label for="fEmail">Електронна пошта</label><input id="fEmail" name="email" type="email" autocomplete="${reg ? "email" : "username"}" maxlength="200" required>
          <label for="fPass">Пароль${reg ? " (від 8 символів)" : ""}</label><input id="fPass" name="password" type="password" autocomplete="${reg ? "new-password" : "current-password"}" maxlength="200" required>
          ${error}<button class="btn wide">${reg ? "Створити акаунт" : "Увійти"}</button>
        </form>
        <p class="swap">${reg ? "Вже маєш акаунт?" : "Ще немає акаунта?"} <button type="button" class="link" data-auth="${reg ? "login" : "register"}">${reg ? "Увійти" : "Зареєструватися"}</button></p>`;
    },

    pay: () => `${steps(2)}<h2 id="shopTitle">Оплата замовлення № ${order.id}</h2>
      <ul class="lines">${groups(order.items).map(g => line(g)).join("")}</ul>
      <p class="sum"><span>До сплати</span><b>${money(order.total)}</b></p>
      <p>Покупець: ${esc(me.user.name)}, ${esc(me.user.email)}</p>
      ${order.until ? `<p>Місця заброньовано для тебе до ${new Date(order.until).toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" })}.</p>` : ""}
      <p class="testnote">Це тестова оплата. Гроші не списуються, дані картки не потрібні.</p>${error}
      <button type="button" class="btn wide" data-pay>Оплатити ${money(order.total)} (тест)</button>
      <button type="button" class="link" data-view="cart">Повернутися до кошика</button>`,

    done: () => `${steps(3)}<h2 id="shopTitle">Дякуємо за покупку</h2>
      <p>Замовлення № ${order.id} оплачено${order.test ? " в тестовому режимі" : ""}. Усе куплене є у твоєму акаунті.</p>
      <ul class="lines">${groups(order.items).map(g => result(g, order)).join("")}</ul>${error}
      <div class="row"><button type="button" class="btn ghost" data-view="account">Мої покупки</button><button type="button" class="btn ghost" data-shopclose>До фільмів</button></div>`,

    account: () => `<h2 id="shopTitle">${esc(me.user.name)}</h2><p>${esc(me.user.email)}</p>
      <h3>Мої покупки</h3>${orders.length ? orders.map(o => `<section class="order"><p><b>№ ${o.id}</b> від ${new Date(o.created).toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" })}, ${money(o.total)}${o.test ? ", тестова оплата" : ""}</p>
        <ul class="lines">${groups(o.items).map(g => result(g, o)).join("")}</ul></section>`).join("") : "<p>Тут з'являться куплені фільми та квитки.</p>"}
      ${error}<button type="button" class="btn ghost" data-logout>Вийти з акаунта</button>`,

    ticket: ({ o, g }) => `<h2 id="shopTitle">${g.places.length > 1 ? "Твої квитки" : "Твій квиток"}</h2>
      ${g.places.map(p => `<article class="pass"><h3>${esc(g.title)}</h3>
        <p><b>${esc(hallName(g.hall))}</b><br>${esc(hallPlace(g.hall))}</p>
        <dl><div><dt>Дата</dt><dd>${date(g.date)}</dd></div><div><dt>Час</dt><dd>${g.time}</dd></div><div><dt>Ряд</dt><dd>${esc(p.row)}</dd></div><div><dt>Місце</dt><dd>${esc(p.seat)}</dd></div></dl>
        <p class="code">${esc(p.code.slice(0, 5))}-${esc(p.code.slice(5))}</p>
        <p>Замовлення № ${o.id}, ${money(p.price)}</p>
        ${o.test ? `<p class="void">Тестовий квиток. Не дійсний для входу в кінотеатр</p>` : ""}</article>`).join("")}
      ${error}<div class="row noprint"><button type="button" class="btn" data-print>Роздрукувати або зберегти PDF</button><button type="button" class="btn ghost" data-view="account">Мої покупки</button></div>`
  };

  function show(name, arg) {
    $("shopBody").innerHTML = views[name](arg);
    if (!dialog.open) dialog.showModal();
    if (name === "seats") paintSeats(); else { dialog.scrollTop = 0; pick = null; }
    const first = $("shopBody").querySelector("input");
    if (first) first.focus(); else { $("shopTitle").tabIndex = -1; $("shopTitle").focus({ preventScroll: true }); }
  }
  /* Одна дія за раз: подвійне натискання не створить двох замовлень */
  async function run(fn) {
    if (busy) return;
    busy = true; dialog.setAttribute("aria-busy", "true");
    if ($("shopError")) $("shopError").textContent = "";
    try { await fn(); }
    catch (e) {
      if (!dialog.open) show("cart");
      $("shopError").textContent = e.message;
      $("shopError").scrollIntoView({ block: "nearest" });
    }
    finally { busy = false; dialog.removeAttribute("aria-busy"); }
  }
  async function checkout() {
    buying = true;
    if (!me.user) return show("auth");
    if (!me.cart.length) return show("cart"); /* усе з кошика гостя вже куплено раніше */
    try { order = await api("POST", "/api/orders", { total: total() }); }
    catch (e) { if (me.user) show("cart"); throw e; } /* після входу помилку видно біля кошика, а не біля форми */
    show("pay");
  }
  const account = async () => { ({ orders } = await api("GET", "/api/orders")); show("account"); };

  /* ---------- Події ---------- */
  document.addEventListener("click", e => {
    if (e.target === dialog) return dialog.close();
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (b.id === "cartBtn") { buying = false; show("cart"); }
    else if (b.id === "userBtn") { buying = false; if (me.user) run(account); else show("auth"); }
    else if ("choose" in d) { if (owns(d.choose) && released(d.choose)) location.hash = "watch-" + d.choose; else show("choose", d.choose); }
    else if ("buy" in d) {
      if (owns(d.buy)) { dialog.close(); location.hash = "watch-" + d.buy; }
      else if (me.cart.includes(d.buy)) show("cart");
      else run(async () => { await setCart([...me.cart, d.buy]); show("cart"); });
    }
    else if ("seats" in d) run(() => openSeats(d.seats));
    else if ("day" in d) run(() => { pick.date = d.day; return setSession(`[data-day="${d.day}"]`); });
    else if ("time" in d) run(() => { pick.time = d.time; return setSession(`[data-time="${d.time}"]`); });
    else if ("seat" in d) {
      if (!pick.seats.delete(d.seat) && pick.seats.size < TICKET.max) pick.seats.add(d.seat);
      paintSeats();
    }
    else if ("addseats" in d) run(async () => {
      const { session, seats } = pick;
      await setCart([...me.cart.filter(k => readItem(k).session !== session), ...[...seats].map(s => `${session}|${s}`)]);
      show("cart");
    });
    else if ("ticket" in d) {
      const o = [order, ...orders].find(x => x && x.id === Number(d.ticket));
      show("ticket", { o, g: groups(o.items).find(g => g.id === d.session) });
    }
    else if ("print" in d) print();
    else if ("watch" in d) { dialog.close(); location.hash = "watch-" + d.watch; }
    else if ("remove" in d) run(async () => { await setCart(me.cart.filter(k => k !== d.remove && readItem(k).session !== d.remove)); show("cart"); });
    else if ("checkout" in d) run(checkout);
    else if ("auth" in d) show("auth", d.auth);
    else if ("pay" in d) run(async () => { const r = await api("POST", "/api/pay", { order: order.id }); order = r.order; signedIn(r); show("done"); });
    else if ("view" in d) { if (d.view === "account") run(account); else show(d.view); }
    else if ("logout" in d) run(async () => { await api("POST", "/api/logout", {}); guest.set([]); orders = []; signedOut(); dialog.close(); });
    else if ("shopclose" in d) dialog.close();
  });
  document.addEventListener("change", e => {
    const { id, value } = e.target;
    if (!pick || !["pickCity", "pickHall"].includes(id)) return;
    run(() => {
      pick.hall = ticketHalls(pick.f).find(h => id === "pickCity" ? h.city === value : hallKey(h) === value);
      return setSession("#" + id);
    });
  });
  document.addEventListener("submit", e => {
    if (e.target.id !== "authForm") return;
    e.preventDefault();
    const form = e.target, data = Object.fromEntries(new FormData(form));
    run(async () => {
      if (!data.email.trim() || !data.password) throw new Error("Заповни пошту й пароль.");
      const r = await api("POST", `/api/${form.dataset.mode}`, { ...data, cart: guest.get() });
      guest.set([]); signedIn(r);
      if (buying) await checkout(); else dialog.close();
    });
  });
  dialog.addEventListener("close", () => { $("shopBody").innerHTML = ""; order = pick = null; });

  const ready = fetch("/api/me").then(r => r.ok ? r.json() : null).then(d => { if (d) me.videos = d.videos; if (d?.user) signedIn(d); }).catch(() => { /* без сервера каталог і кошик працюють, вхід пояснить причину */ });
  return {
    btn, options, paint, ready, owns,
    hasVideo: id => me.videos.includes(id),
    login() { if (!me.user) { buying = false; show("auth"); } }
  };
})();
