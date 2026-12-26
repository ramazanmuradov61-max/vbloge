import { getState, setState } from "../store.js";

const creators = [
  ["ekaterina-volkova", "Красота", "Сравниваю текстуры при дневном свете и показываю результат без ретуши."],
  ["murad", "Образование", "Разбираю сложную тему за минуту. Для курсов снимаю фрагмент урока и беседу с преподавателем."],
  ["amina", "Лайфстайл", "Собираю маршруты по городу, любимые места и находки местных брендов."],
  ["anton", "Путешествия", "Тестирую маршруты выходного дня. В кадре показываю дорогу, цены и места для остановок."],
  ["rasul", "Еда", "Снимаю рецепты вместе с шефами и делаю обзоры новых заведений."],
  ["daria", "Мода", "Показываю, как собрать несколько образов из одной капсулы."],
  ["patimat", "Спорт", "Снимаю короткие тренировки и тестирую экипировку на пробежках."],
  ["adam", "Технологии", "Объясняю возможности техники на простых примерах за рабочим столом."],
  ["maria", "Еда", "Знакомлю с обжарщиками и небольшими кофейнями на побережье."],
  ["magomed", "Дом", "Показываю, как свет и детали меняют интерьер квартиры."],
  ["amina-books", "Образование", "Веду книжный клуб, собираю подборки и обсуждаю полезные курсы."],
  ["vera", "Дом", "Снимаю домашние мастерские, декор и небольшие переделки интерьера."],
  ["ruslan", "Авто", "Проверяю автомобили на городских улицах и горных дорогах Дагестана."],
  ["mira", "Спорт", "Рассказываю о занятиях йогой, восстановлении и спортивных привычках."],
  ["sasha", "Технологии", "Тестирую приложения в работе и записываю короткие разборы экрана."],
  ["local", "Еда", "Собираю гастрономический гид по Дагестану, от пекарен до семейных ресторанов."],
];
const subjects = {
  "Лайфстайл": [["Утро в городе","coffee-duo"],["Аромат дня","perfume"],["Лето на побережье","fashion-outdoor"]],
  "Красота": [["Утренний уход","skincare"],["Тест текстур","cream-texture"],["Сыворотка в дороге","serum"]],
  "Спорт": [["Тренировка со мной","sport-gym"],["Выбор кроссовок","orange-runner"],["Групповая тренировка","yoga-group"]],
  "Еда": [["Гид по кофейням","coffee-flatlay"],["Сезонное меню","dinner"],["Завтрак на двоих","breakfast"],["Хлеб на закваске","bakery"],["Десерт от шефа","dessert"],["С рынка на стол","produce"]],
  "Мода": [["Весенняя капсула","capsule"],["Открытие магазина","boutique"],["Образы на выходные","street-fashion"]],
  "Авто": [["Тест-драйв","automotive"],["За городом","road"],["Городской маршрут","city-walk"]],
  "Дом": [["Гостиная до и после","living"],["Свет в интерьере","desk"],["Рабочее место","tech-studio"]],
  "Путешествия": [["Два дня у озера","mountain"],["Выбираем отель","hotel"],["Ночь в горах","ridge"]],
  "Образование": [["На пробном занятии","workshop"],["Книжный клуб","books"],["Выпускной курса","graduation"]],
  "Технологии": [["Звук в дороге","headphones"],["Неделя с ноутбуком","studio-tech"],["Тест приложения","phone-in-hand"],["Моментальная камера","lenses"]],
};
export function sampleWorks(person) {
  const subjectsForCreator = subjects[person.category] || subjects["Лайфстайл"];
  const offset = Number(person.id.slice(-2)) || 0;
  return Array.from({length:3}, (_,i) => {
    const [title, imageKey] = subjectsForCreator[(offset+i)%subjectsForCreator.length];
    return {title, imageKey, meta: ["Короткое видео","Фоторепортаж","Обзор"][i]};
  });
}

const campaigns = [
  ["Пять минут на утренний уход","Студия «Лума»","Красота","serum","Покажите нанесение сыворотки при дневном свете. Расскажите о текстуре и упаковке."],
  ["Знакомство с преподавателем","Школа «Диалог»","Образование","workshop","Побывайте на пробном уроке и покажите одно упражнение."],
  ["Кофейный маршрут по Дербенту","Кофейня «Двор»","Еда","coffee-duo","Снимите путь от старого города до кофейни и попробуйте фирменный напиток."],
  ["Обед с доставкой","Зелёный стол","Еда","dinner","Снимите распаковку и расскажите о составе ланча и времени доставки."],
  ["Первые пять километров","Старт","Спорт","orange-runner","Расскажите о подготовке к забегу и покажите экипировку на тренировке."],
  ["Свет для гостиной","Мастерская «Дом»","Дом","living","Сравните два сценария освещения в одном интерьере."],
  ["Выходные в горах","Каспий Тревел","Путешествия","mountain","Снимите маршрут с остановками и расскажите, что входит в стоимость тура."],
  ["Книжный клуб у моря","Переплёт","Образование","books","Выберите книгу месяца, прочитайте короткий фрагмент и пригласите на встречу."],
];

const marketMedia = {cafe:"breakfast", care:"skincare", study:"study", wear:"capsule", tech:"headphones", sport:"sport-gym", app:"phone", trail:"hotel",drive:"road"};
const coreMedia = {"nike-air-max":"red-runner","smart-home":"watch"};
const generatedIndex = id => Number(id.split("-").pop()) - 1;
const dateAfter = days => new Date(Date.now()+days*86400000).toISOString().slice(0,10);

export function refreshStudio() {
  const state = getState();
  if (!state.demoMode || state.studioVersion === 1) return;
  const bloggers = state.bloggers.map(person => {
    const index = generatedIndex(person.id);
    const row = person.id.startsWith("public-demo-blogger-") && creators[index];
    if (!row && !["mila-fresh","tech-den","fit-vika","city-food"].includes(person.id)) return person;
    const updated = {...person, verified:person.verified ?? person.status==="Проверен"};
    if (person.id==="mila-fresh" && state.availableFrom && !updated.availableFrom) updated.availableFrom=state.availableFrom;
    if (row) {
      const [mediaKey,category,tone] = row;
      Object.assign(updated,{mediaKey,category,tone});
      const audience = [68,24,91,142,36,118,9,65,41,88,17,121,96,7,51,183][index];
      updated.audience = `${audience} тыс.`;
      updated.avgReach = `${Math.round(audience*.43)} тыс.`;
      updated.audienceProfile = `${category} · ${person.city} и Дагестан. Основная аудитория читает с телефона и смотрит короткие видео.`;
    }
    // Hide only the old, hardcoded July dates. Custom entries survive migration.
    updated.calendar = (person.calendar || []).filter(item => !/^\d{1,2} (июля|августа|сентября): /.test(item));
    return updated;
  });
  const campaignsNext = state.campaigns.map(c => {
    const key = c.id.replace("liquid-market-","");
    const mediaKey = marketMedia[key] || coreMedia[c.id];
    const index = generatedIndex(c.id);
    if (c.id.startsWith("public-demo-campaign-") && campaigns[index]) {
      const [title,brand,category,cover,description] = campaigns[index];
      const original = ["Кофейня «Двор»: утренний маршрут","Студия «Лума»: знакомство с уходом","Школа «Диалог»: пробный урок","Мастерская «Дом»: уютная кухня"];
      if (!original.includes(c.title)) return c;
      return {...c,title,brand,category,mediaKey:cover,description,
        requirements:c.requirements?.startsWith("Сценарий, рекламная") ? description+" Согласуйте черновик до публикации и приложите статистику." : c.requirements};
    }
    if (!mediaKey) return c;
    if (!c.id.startsWith("liquid-market-")) return {...c,mediaKey,category:c.category==="Lifestyle"?"Лайфстайл":c.category};
    const pristine = !c.ownerId && !c.dealIds?.length && c.recruitmentStatus==="published"
      && !state.applications.some(a => a.campaignId===c.id && !a.id.startsWith("liquid-seed-"));
    const deadline = pristine && c.deadline<dateAfter(0) ? dateAfter(14+Object.keys(marketMedia).indexOf(key)) : c.deadline;
    return {...c,mediaKey,deadline,geography:c.geography || (pristine ? "Дагестан" : "")};
  });
  const proposals = ["Начну с маршрута от набережной и покажу завтрак на двоих.","Сниму короткий ролик про завтрак после утренней пробежки.","Хочу снять работу бариста и попробовать сезонное меню.","Предлагаю рассказать о кофейне в подборке любимых мест города.","Покажу, где позавтракать и поработать с ноутбуком.","Сниму утренний влог от заказа до первого глотка кофе.","Добавлю кафе в маршрут выходного дня по Дербенту.","Предлагаю снять на кухне, как готовят фирменное блюдо.","Соберу образ для прогулки и закончу ролик завтраком у вас.","Сниму видео о том, что заказываю после тренировки."];
  const applications = state.applications.map((a,i) => {
    if (!a.id.startsWith("liquid-seed-") || a.status !== "submitted" || a.messages?.length) return a;
    const creator = bloggers.find(b => b.id===a.bloggerId);
    const platform = creator?.channels?.includes("Telegram") ? "Telegram" : "VK Видео";
    return {...a,platform,message:proposals[i%proposals.length],availability:a.availability < dateAfter(0) ? dateAfter(5+i%3) : a.availability};
  });
  const messages = {...state.messages};
  const deals = state.deals.map(d => {
    if (!d.id.startsWith("public-demo-deal-")) return d;
    const campaign = campaignsNext.find(c => c.id===d.campaignId);
    const person = bloggers.find(b => b.id===d.bloggerId);
    if (!campaign || !person) return d;
    const first = (person.displayName || person.name).split(" ")[0];
    const conversation = [
      `${first}, здравствуйте! Обсудим проект «${campaign.title}»?`,
      campaign.description,
      `Да, мне подходит. Могу снять ${person.category==="Еда" ? "в заведении" : "днём при естественном свете"}.`,
      ["Когда удобно обсудить условия?","Когда сможем начать?","Пришлите, пожалуйста, материалы для съёмки.","Собираю черновик, покажу вечером.","Ссылка на публикацию и статистика уже в отчёте.","Спасибо, отчёт согласован!","Спасибо за сотрудничество!"][d.stageIndex],
    ];
    messages[d.chatId] = (messages[d.chatId] || []).map((m,i) => m.id?.startsWith("public-demo-message-") && conversation[i] ?
      {...m,text:conversation[i],fromRole:i<2 || (i===3 && d.stageIndex>=5)?"buyer":"blogger"} : m);
    const display = d.stageIndex===2 && d.status==="Escrow" ? "В резерве" : d.status;
    return {...d,status:display,...(d.stageIndex===0?{stageIndex:1,status:"Ожидание оплаты",stage:"Ожидание оплаты"}:{}),deliverable:d.deliverable?.includes("Shorts")?"Короткое видео и пост":"Видеообзор"};
  });
  const invitations = state.invitations.map(inv => {
    const deal = deals.find(d=>d.invitationId===inv.id);
    if (!deal || !inv.id.startsWith("public-demo-")) return inv;
    return {...inv,dealId:deal.id,chatId:deal.chatId,status:"Accepted"};
  });
  const notifications = state.notifications.map(n => {
    if (!n.id.startsWith("public-demo-notice-")) return n;
    const deal = deals.find(d=>d.id===n.dealId);
    if (!deal) return n;
    const c = campaignsNext.find(c=>c.id===deal.campaignId);
    return {...n,title:c?.title || n.title,text:deal.status,unread:n.unread && [1,4,5].includes(deal.stageIndex),type:"deal"};
  });
  const dealReports = {...state.dealReports};
  for (const deal of deals) {
    if (dealReports[deal.id] || deal.stageIndex<4 || !deal.id.startsWith("public-demo-deal-")) continue;
    const i=generatedIndex(deal.id);
    // Expand the original demo report into the same fields used in the deal room.
    if (!deal.report?.startsWith("Отчет: охват")) continue;
    dealReports[deal.id]={
      dealId:deal.id,reach:(120+i*7)*1000,views:(180+i*11)*1000,clicks:1920+i*94,
      er:(5.2+(i%5)*0.4).toFixed(1).replace(".",",")+"%", comment:"Демонстрационные показатели размещения.",
      reviewStatus:deal.stageIndex===4?"Отправлен":"Подтвержден",updatedAt:deal.createdAt,
    };
  }
  const companies=state.companies.map(company=>company.id==="company-nord-social" && company.description?.startsWith("Команда performance и influencer")
    ? {...company,description:"Подбираем авторов, организуем съёмки и следим за результатами рекламных кампаний для локальных брендов."}
    : company);
  const openingBalance = state.openingBalance ?? 1840000 + deals
    .filter(d=>d.stageIndex>=2 && !/^deal-\d{10}/.test(d.id))
    .reduce((sum,d)=>sum+Number(d.amount),0);
  setState({openingBalance,companies,dealReports,bloggers,campaigns:campaignsNext,applications,messages,deals,invitations,notifications,studioVersion:1});
}
