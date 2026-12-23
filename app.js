"use strict";
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const ALL = "Усі міста";

  /* ---------- Дати ---------- */
  const day = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const daysTo = f => Math.round((day(f.date) - today()) / 864e5);
  const isNow = f => daysTo(f) <= 0;
  const human = f => { const d = day(f.date); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const when = f => { const n = daysTo(f); return n > 1 ? `У кіно з ${human(f)}` : n === 1 ? "Прем'єра завтра" : n === 0 ? "Прем'єра сьогодні" : "Вже в кіно"; };
  const length = f => `${Math.floor(f.min / 60)} год${f.min % 60 ? ` ${f.min % 60} хв` : ""}`;

  /* ---------- Вибір користувача ---------- */
  const store = {
    get(k) { try { return localStorage.getItem("kino." + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem("kino." + k, v); } catch { /* сховище вимкнене: вибір діє до закриття сторінки */ } }
  };
  const cities = [...new Set(HALLS.map(h => h.city))];
  const state = { city: store.get("city"), hall: store.get("hall"), when: "now", genre: "", q: "", kids: false };
  if (!cities.includes(state.city) && state.city !== ALL) state.city = "Київ";

  const film = id => FILMS.find(f => f.id === id);
  const inCity = h => state.city === ALL || h.city === state.city;
  const myHall = () => HALLS.find(h => hallKey(h) === state.hall && inCity(h));
  const hallName = h => `${NETS[h.net].name} ${h.name}`;
  const link = (f, h) => NETS[h.net].film(f.at[h.net], h);

  /* ---------- Шматки розмітки ---------- */
  const cover = (f, cls = "") => `<img class="${cls}" src="https://i.ytimg.com/vi/${f.yt}/maxresdefault.jpg" alt="" loading="lazy" style="object-position:${f.x}% 50%${f.zoom ? `;scale:${f.zoom};transform-origin:50% 12%` : ""}">`;
  const out = (href, cls, body) => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${body}</a>`;
  const ticketsBtn = f => {
    const h = myHall();
    if (h && shows(f, h)) return out(link(f, h), "btn", `На сайт: ${esc(h.name)} ↗`);
    return `<button type="button" class="btn" data-film="${f.id}">${h ? "Інші кінотеатри" : "Обрати кінотеатр"}</button>`;
  };

  /* ---------- Реклама новинок ---------- */
  const ads = () => ADS.map(film).filter(f => f && daysTo(f) > -8);
  let adAt = 0, paused = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function drawAd() {
    const list = ads();
    document.querySelector(".stage").hidden = !list.length;
    if (!list.length) { $("dots").innerHTML = ""; return; }
    adAt = (adAt + list.length) % list.length;
    const f = list[adAt];
    $("screen").style.setProperty("--c", f.color);
    $("screen").innerHTML = `<div class="artbox">${cover(f, "art")}</div>
      <div class="ad-text">
        <p class="tag"><b>Реклама</b>${when(f)}</p>
        <h2>${esc(f.title)}</h2>
        <p class="text">${esc(f.text)}</p>
        <div class="row">${ticketsBtn(f)}<button type="button" class="btn ghost" data-film="${f.id}" data-play>Трейлер</button></div>
      </div>`;
    $("dots").innerHTML = list.map((x, i) => `<button type="button" data-ad="${i}" aria-label="${esc(x.title)}" aria-current="${i === adAt}"><i></i></button>`).join("")
      + `<button type="button" class="pause" data-pause>${paused ? "Увімкнути показ" : "Пауза"}</button>`;
  }
  setInterval(() => {
    if (paused || document.hidden || $("film").open || document.querySelector(".stage").matches(":hover, :focus-within")) return;
    adAt++; drawAd();
  }, 8000);

  const promo = f => `<aside class="promo" style="--c:${f.color}" aria-label="Реклама">${cover(f)}
      <div><p class="tag"><b>Реклама</b>${when(f)}</p><h3>${esc(f.title)}</h3><p>${esc(f.hook)}</p></div>
      <div class="row">${ticketsBtn(f)}<button type="button" class="btn ghost" data-film="${f.id}" data-play>Трейлер</button></div></aside>`;

  /* ---------- Каталог ---------- */
  function drawFilms() {
    const q = state.q.trim().toLowerCase();
    const base = FILMS.filter(f => isNow(f) === (state.when === "now"));
    const genres = [...new Set(base.flatMap(f => f.genres))].sort((a, b) => a.localeCompare(b, "uk"));
    if (!genres.includes(state.genre)) state.genre = "";

    /* Пошук іде по всіх фільмах, щоб не залежати від вкладки */
    const list = (q ? FILMS : base).filter(f =>
      (q || !state.genre || f.genres.includes(state.genre)) && (!state.kids || f.age === 0) &&
      (!q || [f.title, f.orig, f.by, f.cast].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => isNow(b) - isNow(a) || (isNow(a) ? day(b.date) - day(a.date) : day(a.date) - day(b.date)));

    document.querySelectorAll("[data-when]").forEach(b => b.setAttribute("aria-pressed", !q && b.dataset.when === state.when));
    $("genres").innerHTML = ["", ...genres].map(g => `<button type="button" data-genre="${esc(g)}" aria-pressed="${g === state.genre}">${esc(g || "Усі жанри")}</button>`).join("");
    $("genres").hidden = Boolean(q);

    const h = myHall();
    $("status").textContent = !list.length ? "Нічого не знайшлося. Спробуй інший жанр або прибери фільтри."
      : `${q ? "Знайдено" : "Фільмів"}: ${list.length}. ${h ? `Кнопка під фільмом веде на сайт кінотеатру ${hallName(h)}.` : "Обери свій кінотеатр угорі, і кнопка під фільмом вестиме одразу на його сайт."}`;

    const spare = ads().filter(a => !list.includes(a));
    $("grid").innerHTML = list.map((f, i) => {
      const card = `<article class="card" style="--c:${f.color}">
        <button type="button" class="poster" data-film="${f.id}" aria-label="${esc(f.title)}: трейлер і кінотеатри">${cover(f)}<span class="age">${f.age}+</span></button>
        <h3><button type="button" data-film="${f.id}">${esc(f.title)}</button></h3>
        <p>${isNow(f) && daysTo(f) < 0 ? "" : `<b>${when(f)}</b><br>`}${esc(f.genres.join(", "))}<br>${length(f)}</p>
        <div class="acts">${ticketsBtn(f)}${Shop.btn(f)}</div></article>`;
      const ad = !q && i % 5 === 4 && i < list.length - 1 && spare.shift();
      return card + (ad ? promo(ad) : "");
    }).join("");
  }

  /* ---------- Кінотеатри ---------- */
  const ticket = (h, href) => out(href, "ticket", `<small>${esc(NETS[h.net].name)}${state.city === ALL ? `, ${esc(h.city)}` : ""}</small><b>${esc(h.name)}</b><small>${esc(h.addr)}</small>`);
  const cityOptions = () => [ALL, ...cities].map(c => `<option${c === state.city ? " selected" : ""}>${esc(c)}</option>`).join("");

  function drawHalls() {
    const halls = HALLS.filter(inCity);
    $("city").innerHTML = cityOptions();
    $("hall").innerHTML = `<option value="">Мій кінотеатр</option>` + halls.map(h => `<option value="${esc(hallKey(h))}"${hallKey(h) === state.hall ? " selected" : ""}>${esc(hallName(h))}${state.city === ALL ? `, ${esc(h.city)}` : ""}</option>`).join("");
    $("hallsCity").textContent = state.city === ALL ? "України" : `· ${state.city}`;
    $("tickets").innerHTML = halls.map(h => ticket(h, h.url)).join("");
  }
  const drawAll = () => { drawHalls(); drawFilms(); drawAd(); if ($("film").open) drawGo(film($("film").dataset.id)); };

  function setCity(c) {
    state.city = c; store.set("city", c);
    if (!myHall()) { state.hall = ""; store.set("hall", ""); }
    drawAll();
  }

  /* ---------- Вікно фільму ---------- */
  let adTimer = 0;

  function drawGo(f) {
    const mine = myHall();
    const halls = HALLS.filter(h => inCity(h) && shows(f, h)).sort((a, b) => (b === mine) - (a === mine));
    const pick = halls.some(h => NETS[h.net].pick);
    $("go").innerHTML = `<div class="go-head"><h3>${isNow(f) ? "Сеанси на сайтах кінотеатрів" : "Де буде в кіно"}</h3><select id="goCity" aria-label="Місто">${cityOptions()}</select></div>
      ${halls.length ? `<div class="tickets">${halls.map(h => ticket(h, link(f, h))).join("")}</div>
      <p class="note">Посилання відкриває сторінку цього фільму на сайті кінотеатру.${pick ? " Якщо в мережі кілька залів, обери на сайті потрібний." : ""}</p>`
      : `<p>У цьому місті фільму не знайшлося. Обери інше місто або «${ALL}».</p>`}`;
  }

  function startTrailer(f) {
    const p = $("player");
    /* Відкрито просто з диска: YouTube не відтворює відео без адреси сайту, тож показуємо його на YouTube */
    if (location.protocol === "file:") {
      p.innerHTML = `${cover(f, "cover")}${out(`https://www.youtube.com/watch?v=${f.yt}`, "play", `<span class="btn">Дивитися трейлер на YouTube ↗</span>`)}`;
      return;
    }
    p.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${f.yt}?autoplay=1&rel=0" title="Трейлер: ${esc(f.title)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  }

  /* Реклама новинки в блоці box, потім next: трейлер або куплений фільм */
  let afterAd = null;
  function preroll(f, box, next, skip) {
    const list = ads().filter(a => a !== f && !Shop.owns(a.id));
    clearTimeout(adTimer);
    if (!PREROLL.seconds || !list.length) return next();
    afterAd = next;
    const n = Number(store.get("ad")) || 0, a = list[n % list.length];
    store.set("ad", n + 1);
    box.innerHTML = `<div class="preroll" style="--c:${a.color}">${cover(a, "art")}
      <div class="ad-text"><p class="tag"><b>Реклама</b>${when(a)}</p><h3>${esc(a.title)}</h3><p class="text">${esc(a.hook)}</p>
      <button type="button" class="btn ghost" data-film="${a.id}">Про фільм</button></div>
      <span class="time" style="animation-duration:${PREROLL.seconds}s"></span>
      <button type="button" class="btn skipad" data-skip>${skip}</button></div>`;
    adTimer = setTimeout(next, PREROLL.seconds * 1000);
  }

  function openFilm(id, play) {
    const f = film(id), d = $("film");
    if (!f) return;
    clearTimeout(adTimer);
    d.dataset.id = id;
    $("filmBody").innerHTML = `<button type="button" class="close" data-close aria-label="Закрити">×</button>
      <div class="player" id="player">${cover(f, "cover")}<button type="button" class="play" data-trailer><span class="btn">Дивитися трейлер</span></button></div>
      <div class="about"><h2 id="filmTitle">${esc(f.title)}</h2>
        <p class="meta">${[f.orig === f.country ? "" : f.orig, when(f), f.genres.join(", "), length(f), `${f.age}+`, f.country].filter(Boolean).map(esc).join(" · ")}</p>
        <p class="text">${esc(f.text)}</p>
        <p class="cast">${[f.by && `Режисер: ${f.by}.`, f.cast && `У ролях: ${f.cast}.`].filter(Boolean).map(esc).join(" ")}</p>
        <section class="go"><h3>Як дивитимешся?</h3>${Shop.options(f)}</section>
        <section class="go" id="go"></section></div>`;
    drawGo(f);
    if (!d.open) d.showModal();
    d.scrollTop = 0;
    if (location.hash !== "#film-" + id) history.pushState(null, "", "#film-" + id);
    if (play) startTrailer(f); /* трейлер із реклами йде без ще однієї реклами */
  }

  $("film").addEventListener("close", () => {
    clearTimeout(adTimer);
    $("filmBody").innerHTML = "";
    if (location.hash.startsWith("#film-")) history.replaceState(null, "", location.pathname + location.search);
  });

  /* ---------- Перегляд купленого фільму ---------- */
  async function openWatch(id) {
    const f = film(id), d = $("cinema");
    if (!f) return;
    await Shop.ready;
    if (location.hash !== "#watch-" + id) return;
    if (!Shop.owns(id)) { history.replaceState(null, "", "#film-" + id); openFilm(id); return Shop.login(); }
    d.dataset.id = id;
    $("cinemaTitle").textContent = f.title;
    $("cinemaNote").textContent = Shop.hasVideo(id) ? "" : "Це демонстраційний ролик. Відео фільму ще не додано на сайт.";
    if (!d.open) d.showModal();
    preroll(f, $("cinemaBox"), () => play(f), "До фільму");
  }
  function play(f) {
    const key = (Shop.hasVideo(f.id) ? "at." : "demo.") + f.id;
    $("cinemaBox").innerHTML = `<video controls autoplay playsinline controlslist="nodownload" src="/watch/${f.id}" aria-label="${esc(f.title)}"></video>`;
    const v = $("cinemaBox").firstElementChild;
    v.focus();
    /* Продовжуємо з місця, де зупинилися */
    v.addEventListener("loadedmetadata", () => { const t = Number(store.get(key)); if (t > 5 && t < v.duration - 5) v.currentTime = t; });
    let saved = 0;
    const save = () => { if (v.ended || v.currentTime) store.set(key, v.ended ? 0 : Math.floor(v.currentTime)); }; /* під час закриття час скидається на 0, його не записуємо */
    v.addEventListener("timeupdate", () => { if (Math.abs(v.currentTime - saved) > 3) { saved = v.currentTime; save(); } });
    v.addEventListener("pause", save);
    v.addEventListener("ended", save);
    v.addEventListener("error", () => { $("cinemaNote").textContent = "Не вдалося відкрити відео. Онови сторінку й увійди ще раз."; });
  }
  $("cinema").addEventListener("close", () => {
    clearTimeout(adTimer);
    const v = $("cinemaBox").querySelector("video");
    if (v) { v.pause(); v.removeAttribute("src"); v.load(); } /* інакше звук і завантаження тривали б далі */
    $("cinemaBox").innerHTML = "";
    if (location.hash.startsWith("#watch-")) history.replaceState(null, "", $("film").open ? "#film-" + $("film").dataset.id : location.pathname + location.search);
  });

  const route = () => {
    const [, kind, id] = /^#(film|watch)-(.+)$/.exec(location.hash) || [];
    if (kind === "watch") return openWatch(id);
    if ($("cinema").open) $("cinema").close();
    if (kind === "film") { if (!$("film").open || $("film").dataset.id !== id) openFilm(id); }
    else if ($("film").open) $("film").close();
  };
  addEventListener("popstate", route);

  /* ---------- Події ---------- */
  document.addEventListener("click", e => {
    if (e.target === $("film")) return $("film").close();
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if ("film" in d) { openFilm(d.film, "play" in d); if ($("cinema").open) $("cinema").close(); }
    else if ("cinemaclose" in d) $("cinema").close();
    else if ("close" in d) $("film").close();
    else if ("trailer" in d) { const f = film($("film").dataset.id); preroll(f, $("player"), () => startTrailer(f), "До трейлера"); }
    else if ("skip" in d) { clearTimeout(adTimer); afterAd(); }
    else if ("ad" in d) { adAt = Number(d.ad); drawAd(); $("dots").children[adAt].focus(); }
    else if ("pause" in d) { paused = !paused; drawAd(); document.querySelector("[data-pause]").focus(); }
    else if ("when" in d) { state.when = d.when; state.q = $("q").value = ""; drawFilms(); }
    else if ("genre" in d) { state.genre = d.genre; drawFilms(); document.querySelector(`[data-genre="${CSS.escape(d.genre)}"]`).focus(); }
  });
  document.addEventListener("change", e => {
    if (e.target.id === "city" || e.target.id === "goCity") { const id = e.target.id; setCity(e.target.value); $(id)?.focus(); }
    if (e.target.id === "hall") { state.hall = e.target.value; store.set("hall", state.hall); drawAll(); $("hall").focus(); }
    if (e.target.id === "kids") { state.kids = e.target.checked; drawFilms(); }
  });
  $("q").addEventListener("input", e => { state.q = e.target.value; drawFilms(); });

  $("checked").textContent = CHECKED;
  drawAll();
  Shop.paint();
  route();
}
