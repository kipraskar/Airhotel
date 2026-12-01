import type { Lang } from '../data/types';

const lt = {
  connecting: 'Jungiamasi prie duomenų bazės...',
  chooseUser: 'Pasirinkite vartotoją',
  role_admin: 'Administratorius', role_manager: 'Vadyba', role_cleaner: 'Kambarinė',
  pinCode: 'PIN kodas', clearKey: 'Išv.', wrongPin: '❌ Neteisingas PIN',
  tooMany: 'Per daug bandymų. Palaukite 15 min.', loginError: 'Nepavyko prisijungti. Patikrinkite internetą.', checking: 'Tikrinama…',
  demoHint: 'Demo versija: visų PIN 1111. Duomenys netikri.', resetDemo: 'Atstatyti demo duomenis',

  mine: 'Mano', notifications: 'Pranešimai', allRead: 'Visi perskaityti', noNotifs: '📭 Nėra pranešimų',
  chatTitle: '💬 Grupinis chatas', writeMsg: 'Rašyti žinutę...', noMsgs: 'Dar nėra žinučių', send: 'Siųsti',
  logoutQ: 'Atsijungti?', logout: 'Atsijungti', language: 'Kalba', cancel: 'Atšaukti',

  corpA: '🅰 Korpusas A', corpB: '🅱 Korpusas B', all: '📋 Visi',
  admin: '⚙️ Admin', mgmt: '📊 Vadyba', panelAdmin: '👥 Kambarinės ir statistika', panelMgr: '📊 Statistika ir laikai',
  allClean: '✅ Visi tvarkyti', allDirty: '🔧 Visi kapitalinis', mark: '✏️ Žymėti kambarius',
  allQ: 'Pažymėti VISUS kambarius kaip „{s}“?', yes: 'Taip',
  markHint: 'Pasirinkite statusą ir bakstelėkite kambarius – išsaugoma iškart. Bakstelėjus dar kartą – grąžinama „Tvarkinga“.',
  finishMarking: 'Baigti žymėti', pastDay: '📅 {d} — praeities diena',
  search: '🔍  Ieškoti kambario...',

  clean: 'Tvarkinga', pending: 'Įvažiuojantis', dirty: 'Kapitalinis', occupied: 'Gyvenamas', rejected: 'Blogai',
  badly: 'Blogai sutvarkyta', cleaning: 'Tvarkoma', dnd: 'Neįsileista', babyCot: 'Baby cot', pets: 'Su gyvūnais',
  floor1: '1 aukštas', floor2: '2 aukštas', noRooms: '🔍 Nerasta kambarių',

  history: 'Veiksmų istorija', noHistory: 'Dar nėra veiksmų šią dieną', dndHistory: '🔴 Neįsileistų kambarių istorija',
  dndLine: 'Kambarys {room} — neįsileista {n} k.: {dates}',
  h_start: 'Kambarys {room}: {name} pradėjo tvarkyti', h_done: 'Kambarys {room}: → „Tvarkinga“ ({name}, {t})',
  h_rejected: 'Kambarys {room}: ❌ Blogai sutvarkyta ({name})', h_comment: 'Kambarys {room}: komentaras ({name})',
  h_photo: 'Kambarys {room}: nuotrauka ({name})', h_dnd: 'Kambarys {room}: 🔴 Neįsileista ({name})',
  h_guest_out: 'Kambarys {room}: svečias išvyko ({name})', h_problem: 'Kambarys {room}: problema ({name})',

  room: 'Kambarys {room}', corpFloor: 'Korpusas {b} · {f} aukštas',
  time: 'Laikas', start: '▶ Pradėti', finish: '⏹ Baigti', again: '↺ Tvarkyti dar kartą', cancelStart: 'Atšaukti pradėjimą',
  cleanedIn: '✅ Sutvarkytas per {t}', busyOther: 'Šį kambarį dabar tvarko {name}', finishFirst: 'Pirma užbaikite {room}',
  dndBtn: '🔴 Neįsileista', dndOn: '🔴 Neįsileista (atšaukti)',
  status: 'Statusas', guestLeft: 'Svečias išvyko — kambarys laisvas', who: 'Kas tvarkė', unassigned: '— Nepriskirta',
  comment: 'Komentaras', commentPh: 'Pastabos apie kambarį...', rejectPh: 'Kas blogai? (kambarinė tai matys)',
  extras: 'Papildomi reikalavimai', files: 'Failai ir nuotraukos', takePhoto: 'Fotografuoti', gallery: 'Galerija',
  save: '💾 Išsaugoti', saved: '✓ Kambarys {room} išsaugotas', markedDone: '✅ {room} sutvarkytas', undo: 'Atšaukti',
  started: '▶ {room} pradėta', uploading: 'Siunčiama…', syncError: '❌ Nepavyko išsaugoti. Bandykite dar kartą.',
  cleaningsToday: 'Šios dienos tvarkymai', delete: 'Ištrinti', deleteQ: 'Ištrinti šį tvarkymą?',

  n_comment: '<b>{room}</b> — {name}: „{text}“', n_photo: '<b>{room}</b> — {name} pridėjo nuotrauką',
  n_rejected: '<b>{room}</b> — Blogai sutvarkyta! {text}', n_dnd: '<b>{room}</b> — {name}: neįsileista',
  n_problem: '<b>{room}</b> — {name}: {text}', n_guest_out: '<b>{room}</b> — {name}: svečias išvyko',

  panelTitle: '⚙️ Administravimas', monthly: '📅 Mėnesinė ataskaita', excel: '⬇ Excel',
  totalCleaned: '✅ Sutvarkyta iš viso', activeDays: '📅 Aktyvių dienų', avg: '⏱ Vid. laikas', badlyN: '❌ Blogai sutvarkyta',
  fastestMonth: '🏆 Mėnesio greičiausia', typesMonth: '🏷️ Kambarių tipai per mėnesį', vip: '⭐ VIP',
  summary: '📋 Mėnesio suvestinė', cleanerCol: 'Kambarinė', total: 'VISO', dailyList: '📆 Dienos ataskaitos', noMonth: 'Šiam mėnesiui duomenų dar nėra',
  dayReport: '📊 Dienos ataskaita', cleaned: '✅ Sutvarkyta', left: '🧹 Liko', avgTime: '⏱ Vidutinis laikas', progress: 'Progresas',
  fastestToday: '🏆 Greičiausiai dirbo', fastest: '🥇 Greičiausia', slowest: '🐢 Lėčiausia', avgLbl: 'Vid. laikas', rooms: 'kamb.',
  noTimes: 'Dar nėra laikų duomenų šiai dienai', typesToday: '🏷️ Kambarių tipai', productivity: '📊 Kambarinių produktyvumas',
  staffMgmt: '👥 Darbuotojai ir PIN', changePin: 'Keisti PIN', newPinQ: 'Naujas PIN (4 skaitmenys) – {name}', name: 'Vardas', pin4: 'PIN (4 sk.)',
  add: '+ Pridėti', deactivate: 'Išjungti', activate: 'Įjungti', inactive: 'išjungta', pinInvalid: '❌ PIN turi būti 4 skaitmenys',
  enterName: '❌ Įveskite vardą', added: '✓ {name} pridėta', pinChanged: '✓ {name} PIN pakeistas', failed: '❌ Nepavyko',
  csvDone: '✅ Ataskaita atsisiųsta!', today: 'Šiandien',
};

type Dict = typeof lt;
export type Key = keyof Dict;

const uk: Dict = {
  connecting: 'Підключення до бази даних...',
  chooseUser: 'Оберіть користувача',
  role_admin: 'Адміністратор', role_manager: 'Менеджмент', role_cleaner: 'Покоївка',
  pinCode: 'PIN-код', clearKey: 'Стер.', wrongPin: '❌ Невірний PIN',
  tooMany: 'Забагато спроб. Зачекайте 15 хв.', loginError: 'Не вдалося увійти. Перевірте інтернет.', checking: 'Перевірка…',
  demoHint: 'Демо-версія: PIN для всіх 1111. Дані несправжні.', resetDemo: 'Скинути демо-дані',
  mine: 'Мої', notifications: 'Сповіщення', allRead: 'Усі прочитані', noNotifs: '📭 Немає сповіщень',
  chatTitle: '💬 Груповий чат', writeMsg: 'Написати повідомлення...', noMsgs: 'Ще немає повідомлень', send: 'Надіслати',
  logoutQ: 'Вийти?', logout: 'Вийти', language: 'Мова', cancel: 'Скасувати',
  corpA: '🅰 Корпус A', corpB: '🅱 Корпус B', all: '📋 Усі',
  admin: '⚙️ Адмін', mgmt: '📊 Менеджмент', panelAdmin: '👥 Покоївки і статистика', panelMgr: '📊 Статистика і час',
  allClean: '✅ Усі прибрані', allDirty: '🔧 Усі генеральні', mark: '✏️ Позначити номери',
  allQ: 'Позначити ВСІ номери як «{s}»?', yes: 'Так',
  markHint: 'Оберіть статус і торкайтеся номерів – зберігається одразу. Повторний дотик повертає «Прибрано».',
  finishMarking: 'Завершити', pastDay: '📅 {d} — минулий день',
  search: '🔍  Пошук номера...',
  clean: 'Прибрано', pending: 'Заїзд', dirty: 'Генеральне', occupied: 'Проживання', rejected: 'Погано',
  badly: 'Погано прибрано', cleaning: 'Прибирається', dnd: 'Не впустили', babyCot: 'Дитяче ліжечко', pets: 'З тваринами',
  floor1: '1 поверх', floor2: '2 поверх', noRooms: '🔍 Номерів не знайдено',
  history: 'Історія дій', noHistory: 'Сьогодні ще немає дій', dndHistory: '🔴 Історія «не впустили»',
  dndLine: 'Номер {room} — не впустили {n} р.: {dates}',
  h_start: 'Номер {room}: {name} почала прибирання', h_done: 'Номер {room}: → «Прибрано» ({name}, {t})',
  h_rejected: 'Номер {room}: ❌ Погано прибрано ({name})', h_comment: 'Номер {room}: коментар ({name})',
  h_photo: 'Номер {room}: фото ({name})', h_dnd: 'Номер {room}: 🔴 Не впустили ({name})',
  h_guest_out: 'Номер {room}: гість виїхав ({name})', h_problem: 'Номер {room}: проблема ({name})',
  room: 'Номер {room}', corpFloor: 'Корпус {b} · {f} поверх',
  time: 'Час', start: '▶ Почати', finish: '⏹ Завершити', again: '↺ Прибрати ще раз', cancelStart: 'Скасувати початок',
  cleanedIn: '✅ Прибрано за {t}', busyOther: 'Цей номер зараз прибирає {name}', finishFirst: 'Спочатку завершіть {room}',
  dndBtn: '🔴 Не впустили', dndOn: '🔴 Не впустили (скасувати)',
  status: 'Статус', guestLeft: 'Гість виїхав — номер вільний', who: 'Хто прибирав', unassigned: '— Не призначено',
  comment: 'Коментар', commentPh: 'Нотатки про номер...', rejectPh: 'Що не так? (покоївка це побачить)',
  extras: 'Додаткові вимоги', files: 'Файли і фото', takePhoto: 'Сфотографувати', gallery: 'Галерея',
  save: '💾 Зберегти', saved: '✓ Номер {room} збережено', markedDone: '✅ {room} прибрано', undo: 'Скасувати',
  started: '▶ {room} розпочато', uploading: 'Надсилання…', syncError: '❌ Не вдалося зберегти. Спробуйте ще раз.',
  cleaningsToday: 'Прибирання цього дня', delete: 'Видалити', deleteQ: 'Видалити це прибирання?',
  n_comment: '<b>{room}</b> — {name}: «{text}»', n_photo: '<b>{room}</b> — {name} додала фото',
  n_rejected: '<b>{room}</b> — Погано прибрано! {text}', n_dnd: '<b>{room}</b> — {name}: не впустили',
  n_problem: '<b>{room}</b> — {name}: {text}', n_guest_out: '<b>{room}</b> — {name}: гість виїхав',
  panelTitle: '⚙️ Адміністрування', monthly: '📅 Місячний звіт', excel: '⬇ Excel',
  totalCleaned: '✅ Прибрано всього', activeDays: '📅 Активних днів', avg: '⏱ Сер. час', badlyN: '❌ Погано прибрано',
  fastestMonth: '🏆 Найшвидша за місяць', typesMonth: '🏷️ Типи номерів за місяць', vip: '⭐ VIP',
  summary: '📋 Підсумок місяця', cleanerCol: 'Покоївка', total: 'РАЗОМ', dailyList: '📆 Звіти по днях', noMonth: 'За цей місяць даних ще немає',
  dayReport: '📊 Звіт за день', cleaned: '✅ Прибрано', left: '🧹 Залишилось', avgTime: '⏱ Середній час', progress: 'Прогрес',
  fastestToday: '🏆 Найшвидше працювала', fastest: '🥇 Найшвидша', slowest: '🐢 Найповільніша', avgLbl: 'Сер. час', rooms: 'ном.',
  noTimes: 'Ще немає даних про час', typesToday: '🏷️ Типи номерів', productivity: '📊 Продуктивність покоївок',
  staffMgmt: '👥 Працівники і PIN', changePin: 'Змінити PIN', newPinQ: 'Новий PIN (4 цифри) – {name}', name: "Ім'я", pin4: 'PIN (4 цифри)',
  add: '+ Додати', deactivate: 'Вимкнути', activate: 'Увімкнути', inactive: 'вимкнено', pinInvalid: '❌ PIN має бути з 4 цифр',
  enterName: "❌ Введіть ім'я", added: '✓ {name} додано', pinChanged: '✓ {name}: PIN змінено', failed: '❌ Не вдалося',
  csvDone: '✅ Звіт завантажено!', today: 'Сьогодні',
};

const ru: Dict = {
  connecting: 'Подключение к базе данных...',
  chooseUser: 'Выберите пользователя',
  role_admin: 'Администратор', role_manager: 'Менеджмент', role_cleaner: 'Горничная',
  pinCode: 'PIN-код', clearKey: 'Стер.', wrongPin: '❌ Неверный PIN',
  tooMany: 'Слишком много попыток. Подождите 15 мин.', loginError: 'Не удалось войти. Проверьте интернет.', checking: 'Проверка…',
  demoHint: 'Демо-версия: PIN для всех 1111. Данные ненастоящие.', resetDemo: 'Сбросить демо-данные',
  mine: 'Мои', notifications: 'Уведомления', allRead: 'Все прочитаны', noNotifs: '📭 Нет уведомлений',
  chatTitle: '💬 Групповой чат', writeMsg: 'Написать сообщение...', noMsgs: 'Сообщений ещё нет', send: 'Отправить',
  logoutQ: 'Выйти?', logout: 'Выйти', language: 'Язык', cancel: 'Отмена',
  corpA: '🅰 Корпус A', corpB: '🅱 Корпус B', all: '📋 Все',
  admin: '⚙️ Админ', mgmt: '📊 Менеджмент', panelAdmin: '👥 Горничные и статистика', panelMgr: '📊 Статистика и время',
  allClean: '✅ Все убраны', allDirty: '🔧 Все генеральные', mark: '✏️ Отметить номера',
  allQ: 'Отметить ВСЕ номера как «{s}»?', yes: 'Да',
  markHint: 'Выберите статус и нажимайте на номера – сохраняется сразу. Повторное нажатие возвращает «Убрано».',
  finishMarking: 'Закончить', pastDay: '📅 {d} — прошедший день',
  search: '🔍  Поиск номера...',
  clean: 'Убрано', pending: 'Заезд', dirty: 'Генеральная', occupied: 'Проживание', rejected: 'Плохо',
  badly: 'Плохо убрано', cleaning: 'Убирается', dnd: 'Не впустили', babyCot: 'Детская кроватка', pets: 'С животными',
  floor1: '1 этаж', floor2: '2 этаж', noRooms: '🔍 Номера не найдены',
  history: 'История действий', noHistory: 'Сегодня ещё нет действий', dndHistory: '🔴 История «не впустили»',
  dndLine: 'Номер {room} — не впустили {n} р.: {dates}',
  h_start: 'Номер {room}: {name} начала уборку', h_done: 'Номер {room}: → «Убрано» ({name}, {t})',
  h_rejected: 'Номер {room}: ❌ Плохо убрано ({name})', h_comment: 'Номер {room}: комментарий ({name})',
  h_photo: 'Номер {room}: фото ({name})', h_dnd: 'Номер {room}: 🔴 Не впустили ({name})',
  h_guest_out: 'Номер {room}: гость выехал ({name})', h_problem: 'Номер {room}: проблема ({name})',
  room: 'Номер {room}', corpFloor: 'Корпус {b} · {f} этаж',
  time: 'Время', start: '▶ Начать', finish: '⏹ Закончить', again: '↺ Убрать ещё раз', cancelStart: 'Отменить начало',
  cleanedIn: '✅ Убрано за {t}', busyOther: 'Этот номер сейчас убирает {name}', finishFirst: 'Сначала закончите {room}',
  dndBtn: '🔴 Не впустили', dndOn: '🔴 Не впустили (отменить)',
  status: 'Статус', guestLeft: 'Гость выехал — номер свободен', who: 'Кто убирал', unassigned: '— Не назначено',
  comment: 'Комментарий', commentPh: 'Заметки о номере...', rejectPh: 'Что не так? (горничная это увидит)',
  extras: 'Дополнительные требования', files: 'Файлы и фото', takePhoto: 'Сфотографировать', gallery: 'Галерея',
  save: '💾 Сохранить', saved: '✓ Номер {room} сохранён', markedDone: '✅ {room} убран', undo: 'Отменить',
  started: '▶ {room} начат', uploading: 'Отправка…', syncError: '❌ Не удалось сохранить. Попробуйте ещё раз.',
  cleaningsToday: 'Уборки за этот день', delete: 'Удалить', deleteQ: 'Удалить эту уборку?',
  n_comment: '<b>{room}</b> — {name}: «{text}»', n_photo: '<b>{room}</b> — {name} добавила фото',
  n_rejected: '<b>{room}</b> — Плохо убрано! {text}', n_dnd: '<b>{room}</b> — {name}: не впустили',
  n_problem: '<b>{room}</b> — {name}: {text}', n_guest_out: '<b>{room}</b> — {name}: гость выехал',
  panelTitle: '⚙️ Администрирование', monthly: '📅 Месячный отчёт', excel: '⬇ Excel',
  totalCleaned: '✅ Убрано всего', activeDays: '📅 Активных дней', avg: '⏱ Ср. время', badlyN: '❌ Плохо убрано',
  fastestMonth: '🏆 Самая быстрая за месяц', typesMonth: '🏷️ Типы номеров за месяц', vip: '⭐ VIP',
  summary: '📋 Итог месяца', cleanerCol: 'Горничная', total: 'ВСЕГО', dailyList: '📆 Отчёты по дням', noMonth: 'За этот месяц данных ещё нет',
  dayReport: '📊 Отчёт за день', cleaned: '✅ Убрано', left: '🧹 Осталось', avgTime: '⏱ Среднее время', progress: 'Прогресс',
  fastestToday: '🏆 Быстрее всех', fastest: '🥇 Самая быстрая', slowest: '🐢 Самая медленная', avgLbl: 'Ср. время', rooms: 'ном.',
  noTimes: 'Данных о времени ещё нет', typesToday: '🏷️ Типы номеров', productivity: '📊 Продуктивность горничных',
  staffMgmt: '👥 Сотрудники и PIN', changePin: 'Сменить PIN', newPinQ: 'Новый PIN (4 цифры) – {name}', name: 'Имя', pin4: 'PIN (4 цифры)',
  add: '+ Добавить', deactivate: 'Отключить', activate: 'Включить', inactive: 'отключено', pinInvalid: '❌ PIN должен быть из 4 цифр',
  enterName: '❌ Введите имя', added: '✓ {name} добавлена', pinChanged: '✓ {name}: PIN изменён', failed: '❌ Не удалось',
  csvDone: '✅ Отчёт скачан!', today: 'Сегодня',
};

const DICTS: Record<Lang, Dict> = { lt, uk, ru };
export const LANG_NAMES: Record<Lang, string> = { lt: 'LT', uk: 'UA', ru: 'RU' };
const LOCALE: Record<Lang, string> = { lt: 'lt-LT', uk: 'uk-UA', ru: 'ru-RU' };

export function strings(lang: Lang) {
  const d = DICTS[lang] ?? lt;
  const t = (k: Key, v?: Record<string, string | number>) => d[k].replace(/\{(\w+)\}/g, (_, x) => String(v?.[x] ?? ''));
  const time = (ms: number) => new Date(ms).toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit' });
  const date = (dt: Date, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => {
    const s = dt.toLocaleDateString(LOCALE[lang], o); return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const MON: Record<Lang, string[]> = {
    lt: ['sau', 'vas', 'kov', 'bal', 'geg', 'bir', 'lie', 'rgp', 'rgs', 'spa', 'lap', 'gru'],
    uk: ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'],
    ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  };
  const mon = (dt: Date) => MON[lang][dt.getMonth()];
  return { t, time, date, mon, lang };
}
export type S = ReturnType<typeof strings>;

/** Escape text before putting it into HTML strings (the old app didn't, which let anyone inject code). */
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
