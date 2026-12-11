/* Справочные данные: предметы острова, вехи, вопросы дня, идеи свиданий. */
(function () {
  const DAY = 86400000;

  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function fmt(n) { return Math.floor(n).toLocaleString('ru-RU').replace(/\u202f|\u00a0/g, ' '); }

  // Предметы острова: открываются на определённый день вместе
  const ITEMS = [
    { id: 'sprout', day: 0, name: 'росток' },
    { id: 'flowers', day: 7, name: 'цветы' },
    { id: 'bench', day: 30, name: 'лавочка' },
    { id: 'lamp', day: 50, name: 'фонарь' },
    { id: 'house', day: 100, name: 'домик' },
    { id: 'tree', day: 150, name: 'ёлка' },
    { id: 'pond', day: 200, name: 'пруд' },
    { id: 'floor2', day: 300, name: 'второй этаж' },
    { id: 'lighthouse', day: 365, name: 'маяк' },
    { id: 'swing', day: 500, name: 'качели' },
    { id: 'balloon', day: 1000, name: 'воздушный шар' },
  ];

  // Идеи свиданий на вехи (ротация)
  const IDEAS = [
    'горячий шоколад и каток', 'пикник на полу при свечах', 'ночная прогулка с термосом',
    'кино дома под пледом и роллы', 'приготовить блюдо, которое никто не пробовал',
    'сфоткаться в фотобудке', 'поехать на трамвае до конечной', 'настолка и пицца',
    'обменяться плейлистами и слушать вместе', 'нарисовать портреты друг друга за 5 минут',
    'найти самый красивый вид в городе', 'завтрак в кафе, куда ни разу не ходили',
  ];

  const QUESTIONS = [
    'Какое наше свидание ты бы повторил(а) завтра?',
    'Что ты заметил(а) во мне в самый первый день?',
    'Какую песню ты связываешь с нами?',
    'Куда бы ты поехал(а) со мной, если бы деньги не важны?',
    'Что я делаю такого, от чего тебе спокойно?',
    'Какой момент этого месяца был самым смешным?',
    'Какую нашу привычку ты бы оставил(а) навсегда?',
    'Что ты хочешь попробовать вместе в этом году?',
    'Какой подарок от меня ты помнишь лучше всего?',
    'Если бы у нас был питомец, как бы его звали?',
    'Что бы ты сказал(а) себе в день нашего знакомства?',
    'Какое блюдо у нас получится лучше всех?',
    'Опиши наш идеальный выходной в трёх словах',
    'Когда ты понял(а), что это серьёзно?',
    'За что ты сегодня мне благодарен(на)?',
    'Какой фильм мы должны посмотреть вместе?',
    'Что тебя во мне до сих пор удивляет?',
    'Какой наш общий мем самый лучший?',
    'Где бы ты хотел(а) встретить Новый год через 5 лет?',
    'Что я должен(на) знать о тебе, но ещё не знаю?',
    'Какое время года у нас самое красивое?',
    'Какую традицию мы могли бы начать?',
    'Что бы ты положил(а) в нашу капсулу времени?',
    'Какой самый уютный вечер у нас был?',
    'Как бы ты описал(а) нас незнакомцу?',
    'Что из детства ты хочешь мне показать?',
    'Какой навык ты хочешь, чтобы мы освоили вдвоём?',
    'Какое слово лучше всего описывает этот месяц?',
    'Что тебя радует в обычных днях со мной?',
    'Куда мы пойдём, когда будет 1000 дней?',
  ];

  // Вехи: считаются от даты начала (ms)
  function milestones(start) {
    const list = [];
    const add = (kind, title, at, item, sub) => list.push({ id: kind + ':' + title, kind, title, at, item: item || null, sub: sub || '' });

    [10, 50, 100, 200, 300, 500, 1000, 1500, 2000, 3000].forEach((d) => {
      const it = ITEMS.find((i) => i.day === d);
      add('days', fmt(d) + ' ' + plural(d, 'день', 'дня', 'дней'), start + d * DAY, it && it.name);
    });
    [333, 444, 555, 777, 888, 1111, 1234, 2222].forEach((d) =>
      add('fun', fmt(d) + ' ' + plural(d, 'день', 'дня', 'дней'), start + d * DAY, null, 'красивое число'));
    [7, 30].forEach((d) => {
      const it = ITEMS.find((i) => i.day === d);
      add('days', d === 7 ? 'Первая неделя' : 'Первый месяц', start + d * DAY, it && it.name);
    });
    add('days', 'Полгода', addMonths(start, 6));
    [1, 2, 3, 5, 10].forEach((y) =>
      add('year', y === 1 ? 'Год вместе' : fmt(y) + ' ' + plural(y, 'год', 'года', 'лет'), addMonths(start, 12 * y), y === 1 ? 'маяк' : null));
    add('fun', '150 дней', start + 150 * DAY, 'ёлка');
    add('weird', '100 000 минут', start + 1e5 * 60000);
    add('weird', '500 000 минут', start + 5e5 * 60000);
    add('weird', '1 000 000 минут', start + 1e6 * 60000);
    add('weird', '10 000 часов', start + 1e4 * 3600000, null, 'по правилу 10 000 часов вы теперь мастера друг друга');
    add('weird', '20 000 часов', start + 2e4 * 3600000);
    add('weird', '100 недель', start + 100 * 7 * DAY);
    add('weird', '10 000 000 секунд', start + 1e7 * 1000);
    add('weird', '100 000 000 секунд', start + 1e8 * 1000);
    add('weird', 'Дольше, чем летел Perseverance до Марса', start + 203 * DAY, null, 'ровер летел 203 дня');
    add('weird', 'Полный круг Земли вокруг Солнца', start + 365.256 * DAY, null, '940 млн км вместе');

    // Первые разы
    const s = new Date(start);
    const firstNY = new Date(s.getFullYear(), 11, 31, 23, 0).getTime();
    add('first', 'Первый Новый год вместе', firstNY >= start ? firstNY : new Date(s.getFullYear() + 1, 11, 31, 23, 0).getTime());
    const ny2 = (firstNY >= start ? s.getFullYear() + 1 : s.getFullYear() + 2);
    add('first', 'Второй Новый год вместе', new Date(ny2, 11, 31, 23, 0).getTime(), null, 'сравните фото с прошлым');
    let winter = new Date(s.getFullYear(), 11, 1).getTime();
    if (s.getMonth() <= 1) winter = start; // начали зимой
    add('first', 'Первая зима', winter);
    let summer = new Date(s.getFullYear(), 5, 1).getTime();
    if (summer < start) summer = new Date(s.getFullYear() + 1, 5, 1).getTime();
    if (s.getMonth() >= 5 && s.getMonth() <= 7) summer = start;
    add('first', 'Первое лето', summer);
    let v = new Date(s.getFullYear(), 1, 14).getTime();
    if (v < start) v = new Date(s.getFullYear() + 1, 1, 14).getTime();
    add('first', 'Первое 14 февраля', v);

    return list.sort((a, b) => a.at - b.at);
  }

  function addMonths(ms, m) {
    const d = new Date(ms);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + m);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return d.getTime();
  }

  // Забавные сравнения для экрана праздника
  function comparisons(ms) {
    const min = ms / 60000;
    const days = ms / DAY;
    return [
      'Это ' + fmt(days) + ' ' + plural(Math.floor(days), 'день', 'дня', 'дней'),
      'Можно ' + fmt(min / 195) + ' раз посмотреть «Титаник»',
      'Ваши сердца ударили примерно ' + fmt(min * 140) + ' раз',
      'Земля пролетела ' + fmt(days * 2.57) + ' млн км вокруг Солнца',
    ];
  }

  window.OSTROV_DATA = { DAY, ITEMS, IDEAS, QUESTIONS, milestones, comparisons, plural, fmt, addMonths };
})();
