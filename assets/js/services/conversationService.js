import { actorKey, getState, getChat, getDeal, setState, getMessages, messageRole, demoCreatorId } from "../store.js";
import { isPhoto } from "../components/localPhoto.js";

export const draftKey = id => `vbloge.chat.${actorKey()}.${id}`;
export const mine = m => !m.system && messageRole(m)===(getState().currentRole || "buyer");
export function safeLink(raw) {
  try {
    const url=new URL(raw);
    if (["https:","http:"].includes(url.protocol) && url.hostname!=="vbloge.demo") return url.href;
  } catch { /* An incomplete address is not a link. */ }
  return "";
}

export function photoSource(file, width=640) {
  if (!file) return "";
  if (isPhoto(file.image)) return file.image;
  if (/^[a-z0-9-]+$/.test(file.sample || "")) return `./assets/images/campaigns/${file.sample}-${width}.webp`;
  return "";
}

export function reviseMessage(chatId,id,text) {
  const state=getState();
  const deal=getDeal(getChat(chatId)?.dealId);
  const items=getMessages(chatId);
  const item=items.find(m=>m.id===id);
  if (!deal || (state.currentRole==="blogger" && deal.bloggerId!==demoCreatorId) || !item || !mine(item) || item.attachment || item.system || !item.editable)
    throw new Error("Это сообщение нельзя изменить.");
  const value=String(text ?? "").trim();
  if (!value || value.length>4000) throw new Error("Введите от 1 до 4000 символов.");
  const messages=items.map(m=>m===item?{...m,text:value,editedAt:new Date().toISOString()}:m);
  const notifications=state.notifications.map(n=>n.chatId===chatId && n.messageId===id ? {...n,text:value.slice(0,120)} : n);
  setState({messages:{...state.messages,[chatId]:messages},notifications});
}

export function conversationFiles(thread) {
  const state=getState();
  const files=getMessages(thread.id).flatMap(m=>{
    const f=m.attachment;
    if (f && (photoSource(f) || safeLink(f.url))) return [{...f,messageId:m.id}];
    const url=safeLink(m.text);
    return url?[{title:m.text,url,messageId:m.id}]:[];
  }).reverse();
  const materials=state.dealMaterials?.[thread.dealId] || [];
  const report=state.dealReports?.[thread.dealId];
  const links=[{title:"Публикация",url:report?.publicationUrl},...materials];
  for (const f of links) {
    const url=safeLink(f.url);
    if(url && !files.some(x=>safeLink(x.url)===url)) files.push({...f,url});
  }
  return files;
}

// Only the bundled sample messages are enriched. User-created messages and attachments stay untouched.
const seed = {
  "chat-nike-mila":[
    ["m1","Нашла тихую улицу у набережной. Начну с крупного плана кроссовок, потом покажу маршрут."],
    ["m2","Давай! Пришлёшь кадр, чтобы сверить свет и ракурс?"],
    ["m3","Вот такой план. Цвет модели для финальной съёмки оставим красным?","street-sneaker"],
  ],
  "chat-nike-vika":[
    ["m4","Сняла пробежку по лестнице. Как тебе начало ролика?","training-session"],
    ["m5","Динамично! Оставим этот кадр и добавим в конце общий план."],
  ],
  "chat-summer-mila":[
    ["m6","В обзоре показала, как сохранить любимые места. Статистика уже в отчёте."],
    ["m7","Спасибо, проверю переходы и вернусь с ответом сегодня."],
  ],
  "chat-summer-food":[
    ["m8","К обзору приложил подборку мест для завтрака. Вот одно из них.","courtyard"],
    ["m9","Спасибо, Тимур! Отчёт принят, выплату подтвердили."],
  ],
  "chat-school-vika":[
    ["m10","Вика, получится показать подготовку к учебному году в формате короткого видео?"],
    ["m11","Да, начну со своего рабочего стола и покажу, что беру на занятия.","lesson-notes"],
  ],
  "chat-domio-tech":[
    ["m12","Могу показать, как настроить уведомления на часах и телефоне. Подойдёт?"],
    ["m13","Да, и покажи, как убрать лишние оповещения."],
  ],
};
// Sample conversations follow the four existing messages and their original speakers.
const scenes=[
  ["cream-texture","Катя, для ролика нужен естественный свет.","Сыворотку лучше показать вблизи, без фильтров.","Так видно, сколько средства нужно на одно нанесение.","Сможем согласовать съёмку на утро?"],
  ["lesson-notes","Мурад, как познакомить подписчиков с преподавателем?","Хотим показать сам урок. Лучше всего на коротком примере.","Вот с такого задания начнём занятие.","Сколько времени у нас будет в классе?"],
  ["pouring-coffee","Амина, в кофейне можно снимать до открытия.","Бариста будет на месте к восьми. Какой кадр нужен первым?","Для начала ролика предлагаю кадр за стойкой.","Пришлите, пожалуйста, меню с ценами на завтраки."],
  ["salad","Антон, курьер уже в пути. Получилось освободить время на съёмку?","Важно показать порцию целиком и отметить время доставки.","Вот как выглядит обед сразу после распаковки.","Собираю монтаж. Вечером пришлю на согласование."],
  ["morning-run","Расул, спасибо за ролик с забега!","Добавим в отчёт, сколько человек дошли до регистрации?","Да, больше всего переходов было после этого кадра.","Обновил отчёт, можно проверять."],
  ["sofa","Дарья, фотографии гостиной уже у нас.","Какой снимок оставим на обложке?","Я бы выбрала этот. Видно и цвет ткани, и свет от окна.","Отлично, берём! Отчёт согласован."],
  ["sunrise-hills","Патимат, гости спрашивают про пешую часть маршрута.","Можно оставить в подборке снимок с перевала?","Конечно. Вот рассвет с верхней точки тропы.","Спасибо! Отправили подборку участникам следующего выезда."],
  ["coffee-service","Адам, первую встречу книжного клуба проведём в кафе.","Можно снять короткое приглашение за чашкой кофе?","Да, вот место, где будем обсуждать книгу.","Какую дату указываем в приглашении?"],
  ["cosmetic-tube","Мария, как вам идея снять сборы перед утренней сменой?","В кадре нужен крем, который вы берёте с собой.","Предлагаю такой план с акцентом на упаковку.","Подтвердите, пожалуйста, дату размещения."],
  ["work-at-home","Магомед, занятие начнётся в десять.","Сможете показать, как проходит урок из дома?","Поставлю камеру сверху, чтобы были видны руки и ноутбук.","Пришлите ссылку для подключения."],
  ["cafe-window","Амина, столик для съёмки забронировали.","Предлагаю показать, где можно почитать в тишине.","Думаю, место у окна подойдёт.","Сниму ещё вход, чтобы кафе легко было найти."],
  ["kitchen","Вера, посмотрели обзор доставки.","С какого кадра начинается вторая часть?","С распаковки на кухне, вот общий план.","Обе ссылки и статистику добавила в отчёт."],
  ["training-session","Руслан, ролик приняли, спасибо!","Есть кадр с разминки для подборки в канале?","Да, можно взять этот момент на лестнице.","Подходит. Подтвердим выплату сегодня."],
  ["living","Мира, спасибо за обзор домашней студии.","Зрителям понравилось, как меняется свет в комнате.","Вот общий план для вашего портфолио.","Сохранили. Будем рады повторить съёмку весной!"],
  ["lodge","Саша, покажем, где остановиться в горах?","В обзоре расскажите, как работает связь в отеле.","Здесь есть интернет даже на террасе.","Снять ещё короткий тест видеозвонка?"],
  ["books","Добрый день! Хотим провести встречу о кулинарных книгах.","Получится рассказать об этом в вашем гастрономическом гиде?","Да, подберём три книги для обсуждения.","Когда можно приехать на съёмку?"],
];
export function seedConversations() {
  const state=getState();
  if (!state.demoMode || state.conversationEdition) return;
  const messages={...state.messages};
  let previous=new Date();
  state.chatThreads.forEach((thread,i)=>{
    const generated=/^public-demo-chat-(\d+)$/.exec(thread.id);
    const scene=generated && scenes[Number(generated[1])-1];
    if (!seed[thread.id] && !scene) return;
    const end=new Date(previous);
    end.setMinutes(end.getMinutes()-(i ? 44+(i*29)%50 : 8));
    if (i>=2 && (end.getHours()<8 || end.getHours()>21)) {
      if (end.getHours()<8) end.setDate(end.getDate()-1);
      end.setHours(20, 52-i%30);
    }
    previous=end;
    messages[thread.id]=(messages[thread.id] || []).map((m,index)=>{
      const sample=seed[thread.id]?.find(([id])=>id===m.id);
      if (!sample && !(scene && m.id?.startsWith("public-demo-message-"))) return m;
      const shot=sample?.[2] || (scene && index===2 && scene[0]);
      const at=new Date(end);
      at.setMinutes(at.getMinutes()-((seed[thread.id]?.length || 4)-index-1)*(4+i%6));
      const time=at.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
      const text=sample?.[1] || scene?.[index+1] || m.text;
      return {...m,text,createdAt:at.toISOString(),time,...(shot && !m.attachment?{attachment:{sample:shot,title:text}}:{})};
    });
  });
  setState({messages,conversationEdition:1});
}
