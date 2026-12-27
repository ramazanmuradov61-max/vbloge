import {getState,setState} from '../store.js';
export const releaseService = {
 migrate() {
  const s=getState();if(s.marketplaceRelease===3.2)return;
  const names=['Мила Фреш','Денис Лебедев','Виктория Орлова','Тимур Алиев','Катя Волкова','Мурад Магомедов','Амина Исаева','Антон Миронов','Расул Гасанов','Дарья Соколова','Патимат Алиева','Адам Магомедов','Мария Кофе','Магомед Курбанов','Амина Книжная','Вера Дизайн','Руслан Авто','Мира Йога','Саша Код','Дагестан на вкус'];
  const cities=['Махачкала','Каспийск','Дербент','Махачкала'];
  const known=['mila-fresh','tech-den','fit-vika','city-food'];
  const bloggers=s.bloggers.map((b,i)=> known.includes(b.id)||String(b.id).startsWith('public-demo-') ? {...b,price:`от ${[18000,15000,12000,7000][i] || (8000+(i%8)*2500)} ₽`,mediaKey:['mila-fresh','dmitry-lebedev','fit-vika','city-food','ekaterina-volkova','dmitry-lebedev','anna-morozova','dmitry-lebedev','city-food','mila-fresh','fit-vika','dmitry-lebedev','ekaterina-volkova','dmitry-lebedev','anna-morozova','ekaterina-volkova','city-food','mila-fresh','dmitry-lebedev','city-food'][i%20],category:({Lifestyle:'Лайфстайл',Beauty:'Красота'})[b.category] || b.category,displayName:b.displayName||names[i%names.length],region:'Дагестан',city:cities[i%4],isDemo:true,formats:b.formats||(/tech|edu/i.test(b.name)?['Обзор','Видео']:['Видео','Пост'])} : b);
  // Seed-only additions, preserving every ID, campaign and user-authored field.
  const localExamples=[['Кофейня «Двор»: утренний маршрут','Кофейня «Двор»','Еда'],['Студия «Лума»: знакомство с уходом','Студия «Лума»','Beauty'],['Школа «Диалог»: пробный урок','Школа «Диалог»','Образование'],['Мастерская «Дом»: уютная кухня','Мастерская «Дом»','Дом']];
  const campaigns=s.campaigns.map((c,i)=>String(c.id).startsWith('public-demo-') ? {...c,title:localExamples[i%4][0],brand:localExamples[i%4][1],category:localExamples[i%4][2],isDemo:true} : c);
  setState({bloggers,campaigns,marketplaceRelease:3.2});
 }
};
