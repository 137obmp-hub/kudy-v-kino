/* Усі дані сайту. Щоб додати фільм, кінотеатр чи рекламу, досить змінити цей файл.
   Посилання, дати й адреси звірено з сайтами кінотеатрів 16 грудня 2026. */

const CHECKED = "16 грудня 2026";

/* Реклама перед трейлером. seconds: 0 вимикає її зовсім. */
const PREROLL = { seconds: 5 };

/* Ціна фільму в гривнях. ЦІНИ УМОВНІ, постав свої. Окрему ціну фільму задає поле price, наприклад price: 249. */
const PRICE = 199;
const priceOf = f => f.price ?? PRICE;

/* Які новинки крутяться на великому екрані та в рекламних блоках каталогу (id фільмів, за порядком). */
const ADS = ["dune", "avengers", "jumanji", "birds", "wildwood", "rodynne", "asterix"];

/* Мережі. film(slug, hall) будує адресу сторінки фільму на сайті кінотеатру. */
const NETS = {
  mx: { name: "Multiplex", film: s => `https://multiplex.ua/movie/${s}`, pick: true },
  pk: { name: "Планета Кіно", film: s => `https://planetakino.ua/movie/${s}/`, pick: true },
  wz: { name: "Wizoria", film: (s, h) => `https://wizoria.ua/ua/${h.key}/mv/${s}/` },
  cc: { name: "Сінема Сіті", film: (s, h) => `https://cinemaciti.ua/ua/${h.key}/mv/${s}/` },
  os: { name: "Оскар", film: s => `https://oskar.kyiv.ua/uk/movie/${s}`, pick: true },
  kk: { name: "Київкульткластер", film: s => `https://kinokiev.com/films/${s}/`, pick: true }
};

/* Зали: [мережа, місто, назва, адреса, власна сторінка, ключ у посиланні] */
const mx = p => `https://multiplex.ua/cinema/${p}`;
const PK = "https://planetakino.ua/cinemas/";
const HALLS = [
  ["mx", "Київ", "Lavina IMAX", "вул. Берковецька, 6Д", mx("kyiv/lavina")],
  ["mx", "Київ", "Respublika Park IMAX", "Кільцева дорога, 1", mx("kyiv/respublika")],
  ["mx", "Київ", "Retroville ScreenX", "просп. Європейського Союзу, 47", mx("kyiv/retroville")],
  ["mx", "Київ", "Проспект", "вул. Гната Хоткевича, 1В", mx("kyiv/prospect")],
  ["mx", "Київ", "Атмосфера", "Столичне шосе, 103", mx("kyiv/atmosphera")],
  ["mx", "Київ", "Komod", "вул. Шептицького, 4А", mx("kyiv/komod")],
  ["mx", "Київ", "Victoria Gardens", "вул. Лугова, 12", mx("kyiv/karavan")],
  ["mx", "Київ", "ЦУМ", "вул. Хрещатик, 38", mx("kyiv/tsum")],
  ["pk", "Київ", "River Mall", "Дніпровська набережна, 12", PK],
  ["pk", "Київ", "Блокбастер", "просп. Степана Бандери, 34В", PK],
  ["pk", "Київ", "Оболонь", "Оболонський просп., 1Б", PK],
  ["os", "Київ", "Gulliver", "пл. Спортивна, 1а, 7 поверх", "https://oskar.kyiv.ua/gulliver/sessions", "gulliver"],
  ["os", "Київ", "Smart Plaza", "просп. Берестейський, 24, 3 поверх", "https://oskar.kyiv.ua/smart/sessions", "smart"],
  ["cc", "Київ", "Ocean Plaza", "вул. Антоновича, 176, 3 поверх", "https://cinemaciti.ua/ua/cinema-city-kyiv/", "cinema-city-kyiv"],
  ["wz", "Київ", "New Way", "вул. Архітектора Вербицького, 1, 2 поверх", "https://wizoria.ua/ua/kyivnewway/", "kyivnewway"],
  ["kk", "Київ", "Комунальні кінотеатри", "«Флоренція», «Лейпциг», «Ліра», «Старт» та інші", "https://kinokiev.com/cinemas/"],
  ["mx", "Львів", "Victoria Gardens", "вул. Кульпарківська, 226А", mx("lviv/victoriagardens")],
  ["mx", "Львів", "Spartak", "вул. Гетьмана Мазепи, 1Б", mx("lviv/spartak")],
  ["pk", "Львів", "Forum Lviv", "вул. Під Дубом, 7Б", PK],
  ["pk", "Львів", "King Cross Leopolis", "Сокільники, вул. Стрийська, 30", PK],
  ["pk", "Львів", "Leoland", "вул. Мельника, 18", PK],
  ["mx", "Одеса", "Gagarinn Plaza", "вул. Генуезька, 5/2", mx("odesa/gagarinn_plaza")],
  ["mx", "Одеса", "Riviera ScreenX", "Південна дорога, 101А", mx("odesa/riviera")],
  ["pk", "Одеса", "City Center Таїрова", "просп. Небесної Сотні, 2", PK],
  ["pk", "Одеса", "City Center Котовський", "вул. Давида Ойстраха, 32", PK],
  ["cc", "Одеса", "FontanSky Center", "пров. Семафорний, 4, 2 поверх", "https://cinemaciti.ua/ua/cinema-city-odessa/", "cinema-city-odessa"],
  ["mx", "Харків", "Nikolsky", "вул. Григорія Сковороди, 2а", mx("kharkiv/nikolsky")],
  ["mx", "Харків", "Дафі", "вул. Героїв Праці, 9", mx("kharkiv/dafi")],
  ["pk", "Харків", "Французький Бульвар", "вул. Академіка Павлова, 44Б", PK],
  ["mx", "Дніпро", "Караван", "вул. Нижньодніпровська, 17", mx("dnipro/karavandnepr")],
  ["mx", "Дніпро", "Дафі IMAX", "бул. Зоряний, 1А", mx("dnipro/dafi_imax")],
  ["pk", "Дніпро", "Appolo", "вул. Незалежності, 36", PK],
  ["cc", "Вінниця", "Мегамолл", "вул. 600-річчя, 17-Е, 3 поверх", "https://cinemaciti.ua/ua/cinema-city-vinnytsia/", "cinema-city-vinnytsia"],
  ["mx", "Житомир", "Глобал UA", "вул. Київська, 77", mx("zhytomyr/globalua")],
  ["mx", "Кривий Ріг", "Victory Plaza", "просп. Центральний, 37", mx("kryvyi_rih/victoriaplaza")],
  ["mx", "Луцьк", "Промінь", "просп. Грушевського, 2", mx("lutsk/promin")],
  ["mx", "Миколаїв", "City Center", "просп. Центральний, 98", mx("mykolaiv/citycenter")],
  ["wz", "Миргород", "ТЦ Мир", "вул. Гоголя, 147, 3 поверх", "https://wizoria.ua/ua/myrgorod/", "myrgorod"],
  ["mx", "Полтава", "Екватор", "вул. Ковпака, 26", mx("poltava/ekvator")],
  ["wz", "Полтава", "Конкорд", "вул. Європейська, 60А, 4 поверх", "https://wizoria.ua/ua/poltavakonkord/", "poltavakonkord"],
  ["pk", "Суми", "Мануфактура", "вул. Харківська, 2/2", PK],
  ["mx", "Ужгород", "Pannonia", "пл. Поштова, 4а", mx("uzhhorod/pannonia")],
  ["mx", "Хмельницький", "Оазис", "вул. Степана Бандери, 2А", mx("khmelnytskyi/oazis")],
  ["mx", "Черкаси", "Любава", "бул. Шевченка, 208/1", mx("cherkasy/lyubava")],
  ["mx", "Черкаси", "Дніпро Плаза", "вул. Припортова, 34", mx("cherkasy/dniproplaza")],
  ["cc", "Чернівці", "Bukovyna Mall", "вул. Галицький Шлях, 11, 2 поверх", "https://cinemaciti.ua/ua/cinema-city-chernivtsi/", "cinema-city-chernivtsi"],
  ["mx", "Чернігів", "Hollywood", "просп. Левка Лук'яненка, 74", mx("chernihiv/hollywood")]
].map(([net, city, name, addr, url, key], i) => ({ id: "h" + i, net, city, name, addr, url, key }));

/* Фільми.
   date  прем'єра в Україні; від неї сайт сам вирішує, «зараз» це чи «скоро»
   min   тривалість у хвилинах, age вікове обмеження, yt трейлер на YouTube
   color тло рекламного екрана, x зсув обкладинки (у %), zoom збільшення, щоб сховати напис
   at    де йде: мережа → частина адреси сторінки фільму
   only  якщо фільм є не в усіх залах мережі: мережа → ключі залів */
const FILMS = [
  { id: "dune", price: 249, title: "Дюна: Частина третя", orig: "Dune: Part Three", date: "2026-12-17", min: 151, age: 16,
    genres: ["Фантастика", "Пригоди", "Драма"], country: "США", by: "Дені Вільньов",
    cast: "Тімоті Шаламе, Зендея, Роберт Паттінсон, Аня Тейлор-Джой", yt: "iNOCNYJEt9g", color: "#8f3208", x: 0,
    hook: "Фінал трилогії Дені Вільньова",
    text: "Минуло майже двадцять років, відколи Пол Атрід став правителем Імперіуму. Тепер він має справу з наслідками своєї влади: повстанням, зрадами і змовою, у центрі якої опиняється Чані.",
    at: { mx: "356700", pk: "dune-part-three", wz: "dune_part_three", cc: "dune_part_three", os: "dyuna-chastina-tretya", kk: "duna-castina-treta-4196" } },
  { id: "avengers", price: 249, title: "Месники: Сходження Доктора Дума", orig: "Avengers: Doomsday", date: "2026-12-17", min: 151, age: 12,
    genres: ["Екшн", "Фантастика", "Пригоди"], country: "США", by: "Джо Руссо, Ентоні Руссо",
    cast: "Роберт Дауні-молодший, Педро Паскаль, Ванесса Кірбі, Том Гіддлстон", yt: "g3dSmTRUXVI", color: "#1d4a30", x: 14,
    hook: "Три всесвіти проти одного лиходія",
    text: "Герої трьох різних всесвітів сходяться на одному небезпечному шляху. Доктор Дум стає загрозою, якої Месники, Фантастична четвірка та Люди Ікс ще не бачили.",
    at: { mx: "356405", pk: "avengers-doomsday", wz: "avengers_doomsday", cc: "avengers_doomsday", os: "mesniki-skhodzhennya-doktora-duma", kk: "mesniki-shodzenna-doktora-duma-4198" } },
  { id: "jumanji", title: "Джуманджі: Велика втеча", orig: "Jumanji: Open World", date: "2026-12-24", min: 121, age: 12,
    genres: ["Пригоди", "Комедія", "Екшн"], country: "США", by: "Джейк Касдан",
    cast: "Двейн Джонсон, Джек Блек, Кевін Гарт, Карен Ґіллан", yt: "mvNzslafvYc", color: "#14503f", x: 10,
    hook: "Тепер гра приходить у наш світ",
    text: "Команда вже не раз перемагала смертельно небезпечну гру, але цього разу джунглі та фантастичні створіння вириваються в реальність. Старі правила більше не діють.",
    at: { mx: "356699", pk: "jumanji-open-world", kk: "dzumandzi-velika-vteca-4236" } },
  { id: "birds", title: "Angry Birds у кіно 3", orig: "The Angry Birds Movie 3", date: "2026-12-25", min: 98, age: 0,
    genres: ["Мультфільм", "Комедія", "Сімейний"], country: "США, Фінляндія", by: "Джон Райс",
    cast: "Джейсон Судейкіс, Емма Маєрс, Кеке Палмер", yt: "Ux3FI3eHlkA", color: "#9c1c22", x: 10,
    hook: "Ред став татом",
    text: "На сердитого птаха Реда чекає найбільше випробування: виховати пташенят і водночас урятувати світ.",
    at: { mx: "357179", pk: "the-angry-birds-movie-3", cc: "the_angry_birds_movie3", os: "angry-birds-u-kino-3", kk: "angry-birds-u-kino-3-4235" } },
  { id: "rodynne", title: "Родинне свято", orig: "Україна", date: "2026-12-31", min: 95, age: 0,
    genres: ["Комедія", "Драма", "Сімейний"], country: "Україна", by: "Денис Тарасов",
    cast: "Віктор Жданов, Андрій Ісаєнко, Леся Самаєва, Анна Бірзул", yt: "-6G0PaBkzuM", color: "#7a2e1b", x: 10,
    hook: "Українська різдвяна комедія",
    text: "Колишній військовий Тарас Грінченко давно живе сам, а діти до нього не їздять. Напередодні Різдва родина вперше за багато років сідає за один стіл.",
    at: { mx: "357096", pk: "rodynne-svyato", kk: "rodinne-svato-4237" } },
  { id: "asterix", title: "Астерікс у Королівстві Нубії", orig: "Astérix : Le Royaume de Nubie", date: "2026-12-31", min: 86, age: 0,
    genres: ["Мультфільм", "Пригоди", "Сімейний"], country: "Франція", by: "Александр Хебоян",
    cast: "Крістіан Клав'є, Франсуа-Ксав'є Демезон", yt: "LUmXpzDLplI", color: "#1c4f86", x: 10,
    hook: "Туди, де ростуть баобаби",
    text: "Через помилку з еліксиром молодості грізні галли перетворилися на галасливих дітлахів. Астерікс і Обелікс вирушають по легендарне насіння баобаба.",
    at: { mx: "357132", pk: "asterix-le-royaume-de-nubie" } },
  { id: "dates12", title: "12 побачень до Різдва", orig: "12 Dates of Christmas", date: "2026-12-31", min: 96, age: 12,
    genres: ["Мелодрама", "Комедія"], country: "США", by: "Девід Ліппер",
    cast: "Люсі Гейл, Ієн Гардінг, Пол Бен-Віктор", yt: "CywlZW85wPc", color: "#7c1d3a", x: 10,
    hook: "Дванадцять тижнів, щоб закохатися",
    text: "Успішна підприємиця Крістін присвятила весь свій час бізнесу. До Різдва лишається дванадцять тижнів, і вона вирішує нарешті знайти кохання.",
    at: { mx: "357145", pk: "the-twelve-dates-of-christmas" } },
  { id: "lesya", title: "Два Різдва, одна Леся", orig: "Україна", date: "2027-01-01", min: 95, age: 12,
    genres: ["Комедія", "Фентезі", "Сімейний"], country: "Україна", by: "",
    cast: "Леся Нікітюк, Володимир Кравчук, Ірма Вітовська, Віталій Салій", yt: "lPcvh6JSQvc", color: "#7c1d3a", x: 10,
    hook: "А якби тоді я поїхала?",
    text: "Чотирнадцять років тому Леся обрала Олега замість кар'єри телезірки й досі думає, яким було б її життя, якби вона вирішила інакше.",
    at: { mx: "357191", pk: "dva-rizdva-odna-lesya" } },
  { id: "wildwood", title: "Диволіс", orig: "Wildwood", date: "2027-01-07", min: 131, age: 12,
    genres: ["Мультфільм", "Фентезі", "Пригоди"], country: "США", by: "Студія Laika",
    cast: "Пейтон Елізабет Лі, Джейкоб Трембле, Кері Малліґан, Магершала Алі", yt: "7_CLNFMGqBQ", color: "#25483f", x: 10,
    hook: "Нова лялькова анімація від Laika",
    text: "Прю та її однокласник Кертіс вирушають до Диволісу, загадкового світу магії, захованого від людських очей. Подорож може змінити долю її родини.",
    at: { mx: "357066", pk: "wildwood" } },
  { id: "werwulf", title: "Вервульф", orig: "Werwulf", date: "2027-01-07", min: 120, age: 18,
    genres: ["Жахи", "Фентезі"], country: "США, Велика Британія", by: "Роберт Еґґерс",
    cast: "Аарон Тейлор-Джонсон, Лілі-Роуз Депп, Віллем Дефо", yt: "LZCCSEvLfLM", color: "#2c3440", x: 10,
    hook: "Роберт Еґґерс повертається до жахів",
    text: "Історія про відданість, давнє прокляття і темряву, яку людина носить у собі.",
    at: { mx: "357188", pk: "werwulf" } },
  { id: "beekeeper", title: "Бджоляр 2", orig: "The Beekeeper 2", date: "2027-01-14", min: 120, age: 16,
    genres: ["Екшн", "Трилер"], country: "США, Велика Британія", by: "Тімо Тьяджанто",
    cast: "Джейсон Стейтем, Джеремі Айронс, Еммі Рейвер-Лемпман", yt: "un8A2eyq5zo", color: "#6b4208", x: 10,
    hook: "Стейтем знову чистить вулик",
    text: "Колишній агент таємної організації «Бджолярів» повертається до справи, щоб очистити вулик від трутнів.",
    at: { mx: "357314", pk: "the-beekeeper-2" } },

  { id: "arnie", price: 149, title: "Бойові мурахи Арні і Барні", orig: "Arnie & Barney", date: "2026-12-10", min: 77, age: 0,
    genres: ["Мультфільм", "Комедія", "Сімейний"], country: "Німеччина, Ірландія", by: "Шон Х'юстон", cast: "",
    yt: "eOSt78rXnZI", color: "#2f5a1c", x: 10, hook: "Двоє диваків рятують луг",
    text: "Через страшну посуху комахи в небезпеці. Поки мурахи-солдати шукають вихід, найнедолугіші друзі мурашника беруться до справи самі.",
    at: { mx: "357232", pk: "arnie-barney", cc: "arnienbarney", os: "boyovi-murakhi-arni-i-barni" } },
  { id: "seeall", title: "Ти побачиш все", orig: "You Can See Everything", date: "2026-12-10", min: 174, age: 16,
    genres: ["Документальний", "Детектив"], country: "США", by: "Нейтан Філдер, Ленс Оппенгейм",
    cast: "Елізабет Голмс, Нейтан Філдер, Аманда Сейфрід", yt: "3L4M99HG3f4", color: "#3a3a3a", x: 10,
    hook: "Документальний експеримент студії A24",
    text: "За 34 дні до ув'язнення засновниця стартапу Theranos Елізабет Голмс запрошує знімальну групу фіксувати кожен її крок. Портрет злочинниці розтягується на три роки.",
    at: { mx: "357346", pk: "you-can-see-everything", cc: "you_can_see_everything" } },
  { id: "debut", title: "Дебют", orig: "The Debut", date: "2026-12-10", min: 105, age: 12,
    genres: ["Драма", "Комедія"], country: "США", by: "Джессі Айзенберг",
    cast: "Джуліанна Мур, Пол Джаматті, Хейлі Бейлі", yt: "p-vgbUfKuYw", color: "#5b2a4c", x: 78,
    hook: "Джуліанна Мур у комедії A24",
    text: "Скромну домогосподарку несподівано обирають на роль у виставі місцевого театру. Під впливом владного режисера межа між побутом і сценою зникає.",
    at: { pk: "debut", cc: "the_debut", os: "debyut" } },
  { id: "mongoose", title: "Мангуст", orig: "The Mongoose", date: "2026-12-10", min: 98, age: 16,
    genres: ["Екшн", "Трилер"], country: "США, Австралія", by: "Марк Ванселоу",
    cast: "Ліам Нісон, Маріса Томей, Вінг Реймс", yt: "X8Vxr8nQ3hk", color: "#5c3a16", x: 50, zoom: 1.45,
    hook: "Погоня через усю країну наживо",
    text: "Ветерана Раяна Фланаґана звинувачують у вбивстві. Він тікає на своєму «Мустангу», а за погонею в прямому етері стежать мільйони глядачів.",
    at: { cc: "the_mongoose", os: "mangust" }, only: { os: ["gulliver"] } },
  { id: "violent", title: "Люта нічка 2", orig: "Violent Night 2", date: "2026-12-03", min: 110, age: 16,
    genres: ["Екшн", "Комедія"], country: "США", by: "Томмі Віркола",
    cast: "Девід Гарбор, Крістен Белл, Джаред Гарріс", yt: "ommtQQfKluU", color: "#7d1717", x: 10,
    hook: "Найнебезпечніший Санта повернувся",
    text: "Кримінальний бос захопив цілий торговельний центр, а Санта втратив свою магію. Лишаються кулаки, кмітливість і місіс Клаус.",
    at: { mx: "357212", pk: "violent-night-2", cc: "violent_night_2", os: "lyuta-nichka-2" } },
  { id: "crazy", title: "Скажене Різдво", orig: "Україна", date: "2026-11-26", min: 90, age: 0,
    genres: ["Комедія", "Сімейний"], country: "Україна", by: "Валентин Шпаков",
    cast: "Назар Задніпровський, Поліна Василина, Юрій Горбунов", yt: "lf-t7QwL5-0", color: "#1f4f5c", x: 10,
    hook: "Маленька брехня напередодні свят",
    text: "Щоб зібрати дітей на Різдво, Василь Середюк каже, що важко хворий. Він так заплутується у вигадках, що ризикує лишитися на свято сам.",
    at: { mx: "356984", pk: "skazhene-rizdvo", cc: "crazy_christmas" } },
  { id: "hexed", title: "Чарокрай: Королівство магії", orig: "Hexed", date: "2026-11-26", min: 109, age: 0,
    genres: ["Мультфільм", "Фентезі", "Сімейний"], country: "США", by: "Фон Вірасунторн, Джейсон Генд",
    cast: "Гейлі Стайнфельд, Рашіда Джонс", yt: "gYvLhb5fjiY", color: "#4a2a72", x: 10,
    hook: "Нова анімація Disney про відьом",
    text: "Підлітка Біллі раптом відкриває в собі магічні здібності, і вони переносять її до прихованого царства відьом. Разом із мамою вона розкриває сімейні таємниці.",
    at: { mx: "357149", pk: "hexed", cc: "hexed", wz: "hexed" }, only: { wz: ["kyivnewway", "poltavakonkord"] } },
  { id: "fockers", title: "Знайомство з Факерами 3", orig: "Focker-In-Law", date: "2026-11-26", min: 105, age: 12,
    genres: ["Комедія"], country: "США", by: "Джон Гамбург",
    cast: "Роберт Де Ніро, Бен Стіллер", yt: "K0x84YOK7V4", color: "#24507a", x: 10,
    hook: "Коло довіри стає ширшим",
    text: "Продовження сімейної комедії про Факерів і найсуворішого тестя в кіно. До кола довіри проситься ще одна людина.",
    at: { mx: "356679", pk: "znayomstvo-z-fakeramy-3", cc: "focker_in_law" } },
  { id: "hunger", title: "Голодні ігри: Світанок перед Жнивами", orig: "The Hunger Games: Sunrise on the Reaping", date: "2026-11-19", min: 158, age: 16,
    genres: ["Фантастика", "Екшн"], country: "США", by: "Френсіс Лоуренс",
    cast: "Джозеф Зада, Маккенна Грейс, Рейф Файнс, Ель Фаннінґ", yt: "Fb0iNqlxe1w", color: "#7a3410", x: 3,
    hook: "Історія молодого Геймітча",
    text: "П'ятдесяті Голодні ігри, удвічі більше трибутів. Шістнадцятирічний Геймітч Абернеті з Округу 12 потрапляє на арену за 24 роки до подій першого фільму.",
    at: { mx: "356686", cc: "the_hunger_games_sunrise_on_the_reaping", os: "golodni-igri-svitanok-pered-zhnivami" } },
  { id: "mykolai", title: "S Миколай та загублений лист", orig: "Україна", date: "2026-11-19", min: 120, age: 0,
    genres: ["Комедія", "Сімейний"], country: "Україна", by: "Олександр Кирієнко",
    cast: "Віктор Жданов, Артемій Єгоров, Ірина Кудашова", yt: "8D__hlThOdE", color: "#27486e", x: 3,
    hook: "Лист, що чекав тридцять років",
    text: "У карпатському готелі помічники Миколая знаходять непрочитаний дитячий лист. Хлопчик, який його написав, виріс і перестав вірити в дива, і це треба виправити до свята.",
    at: { mx: "357097", pk: "s-mykolai-ta-zahublenyi-lyst", cc: "st_nicholas_and_the_lost_letter" }, only: { cc: ["cinema-city-odessa", "cinema-city-chernivtsi"] } },
  { id: "ebenezer", title: "Скрудж і духи Різдва", orig: "Ebenezer", date: "2026-11-12", min: 117, age: 12,
    genres: ["Фентезі", "Драма", "Комедія"], country: "США", by: "Тай Вест",
    cast: "Джонні Депп, Руперт Ґрінт", yt: "oYoI8FT5J4M", color: "#1d4450", x: 10,
    hook: "Джонні Депп у ролі Скруджа",
    text: "Нова версія класичної історії Діккенса. Напередодні свята скнара Ебенізер Скрудж зустрічає різдвяних духів і дістає шанс на спокуту.",
    at: { mx: "357199", pk: "ebenezer", wz: "ebenezer", cc: "ebenezer", os: "skrudzh-i-dukhi-rizdva" } }
];

/* ---------- Квитки в кінотеатр ----------
   УВАГА: розклад, схема зали й ціна УМОВНІ. Справжні сеанси та місця може надати лише сам кінотеатр за договором.
   Коли він буде, заміни sessionTimes на дані кінотеатру. Цим кодом користуються і сторінка, і сервер. */
const TICKET = {
  price: 200,                                          /* грн за місце */
  times: ["10:20", "13:10", "16:00", "18:50", "21:30"],
  days: 7,                                             /* скільки днів показувати */
  ahead: 14,                                           /* за скільки днів відкривається продаж */
  rows: 7, seats: 8,
  max: 6                                               /* місць на один сеанс в одному замовленні */
};

const hallKey = h => `${h.net}/${h.city}/${h.name}`;
const shows = (f, h) => Boolean(f.at[h.net]) && (!f.only?.[h.net] || f.only[h.net].includes(h.key));
/* «Комунальні кінотеатри» — це кілька залів в одному рядку, тож сеансу для них не обрати */
const ticketHalls = f => HALLS.filter(h => h.net !== "kk" && shows(f, h));

const kyivNow = () => new Date().toLocaleString("sv", { timeZone: "Europe/Kyiv" }).slice(0, 16); /* РРРР-ММ-ДД ГГ:ХХ */
const addDays = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);

function sessionTimes(f, h, date, now = kyivNow()) {
  let n = 0;
  for (const c of f.id + hallKey(h) + date) n = (n * 31 + c.codePointAt(0)) % 9973;
  return TICKET.times.filter((t, i) => i !== n % 5 && i !== (n + 2) % 5 && `${date} ${t}` > now);
}
function sessionDays(f, h, now = kyivNow()) {
  const today = now.slice(0, 10), start = f.date > today ? f.date : today, last = addDays(today, TICKET.ahead);
  return Array.from({ length: TICKET.days }, (_, i) => addDays(start, i)).filter(d => d <= last && sessionTimes(f, h, d, now).length);
}

/* Товар у кошику — це рядок:
   "dune"                                         перегляд онлайн
   "dune|mx/Київ/Lavina IMAX|2026-12-18|18:50|4-5"  квиток: фільм, зал, день, час, ряд і місце */
function readItem(key) {
  const [film, hall, date, time, place] = String(key).split("|");
  if (!hall) return { key, film };
  const [row, seat] = String(place).split("-");
  return { key, film, hall, date, time, place, row, seat, session: [film, hall, date, time].join("|") };
}
/* Порожній рядок означає, що товар можна купити */
function itemProblem(key, now = kyivNow()) {
  const i = readItem(key), f = FILMS.find(x => x.id === i.film);
  if (!f) return "Такого фільму немає.";
  if (key === f.id) return "";
  const h = ticketHalls(f).find(x => hallKey(x) === i.hall);
  if (!h || !sessionDays(f, h, now).includes(i.date) || !sessionTimes(f, h, i.date, now).includes(i.time)) return "Цей сеанс уже недоступний.";
  const ok = /^[1-9]\d?-[1-9]\d?$/.test(i.place) && Number(i.row) <= TICKET.rows && Number(i.seat) <= TICKET.seats;
  return ok && key === `${i.session}|${i.place}` ? "" : "Такого місця немає.";
}
const itemPrice = key => { const i = readItem(key); return i.hall ? TICKET.price : priceOf(FILMS.find(f => f.id === i.film)); };
