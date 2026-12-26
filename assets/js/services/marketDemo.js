import {getState,setState} from "../store.js";

export function seedMarketplace() {
  const state=getState();
  if(state.liquidMarketplaceSeed || !state.demoMode) return;
  const date=days=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
  const ideas=[
    ["cafe","Кофейня «Двор»","Утро начинается во дворе","Еда","cafe-story","Снимите короткий обзор завтрака и пространства."],
    ["care","Студия «Лума»","Уход в привычном ритме","Красота","luma-beauty","Покажите один продукт в повседневной рутине."],
    ["trail","Каспий Тревел","Выходные у моря","Путешествия","travel-coast","Соберите маршрут выходного дня с тремя остановками."],
    ["wear","Линия","Слой на каждый день","Мода","fashion-edit","Снимите три сочетания из новой коллекции."],
    ["tech","Медиа Лаб","Рабочее место без шума","Технологии","tech-studio","Покажите технику в рабочем процессе."],
    ["drive","Каспий Драйв","Маршрут за город","Авто","automotive","Расскажите о подготовке к короткой поездке."],
    ["study","Школа «Диалог»","Первый урок","Образование","education-lab","Покажите, как проходит пробное занятие."],
    ["app","Город рядом","Прогулка с приложением","Приложения","app-launch","Покажите один сценарий использования приложения."],
    ["sport","Старт","Неделя в движении","Спорт","nike-sneakers","Снимите короткую личную историю о регулярной тренировке."],
  ];
  const campaigns=ideas.map(([key,brand,title,category,mediaKey,requirements],i)=>({
    id:"liquid-market-"+key,brand,title,category,mediaKey,requirements,description:requirements,goal:"Познакомить аудиторию с локальным брендом",
    platform:"Telegram, VK Видео",channels:["Telegram","VK Видео"],budget:200000+i*10000,maxPricePerBlogger:20000,
    deadline:date(14+i),visibility:"open",recruitmentStatus:"published",targetBloggerCount:10,minAudience:0,maxAudience:2000000,
    geography:"",format:"Короткое видео",niche:category,bloggerIds:[],dealIds:[],status:"Подбор",progress:10,isDemo:true,
  }));
  const applications=state.bloggers.filter(b=>b.id!=="mila-fresh").slice(0,10).map((b,i)=>({
    id:"liquid-seed-"+b.id,campaignId:campaigns[0].id,bloggerId:b.id,proposedPrice:12000+i*500,
    platform:"Telegram",availability:date(7+i%3),status:"submitted",createdAt:new Date().toISOString(),
    message:"Предлагаю короткое видео о завтраке и атмосфере кофейни. Согласую сценарий перед съемкой.",
  }));
  setState({liquidMarketplaceSeed:true,campaigns:[...state.campaigns,...campaigns],applications:[...state.applications,...applications]});
}
