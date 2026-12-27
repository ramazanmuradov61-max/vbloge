import { demoCreatorId, getBlogger, getState, setState } from "../store.js";
import { escapeHtml as e } from "./ui.js";
import { icon } from "./icons.js";
import { localPhoto, storageMessage } from "./localPhoto.js";

export function profileEditor(creator,company) {
  const personal = getState().currentRole==="blogger";
  return `<dialog id="profile-editor"><form class="form">
    <h2>Редактировать профиль</h2>
    ${personal?`<label class="photo-input">${icon("image")}<span>Изменить портрет</span><input name="portrait" type="file" accept="image/jpeg,image/png,image/webp,image/avif"></label>`:""}
    <label class="field">${personal?"Имя автора":"Название компании"}
      <input name="display" value="${e(personal?creator.displayName||creator.name:company.name)}" required maxlength="70"></label>
    ${personal?`<div class="grid cols-2">
      <label class="field">Город<input name="city" value="${e(creator.city)}" required maxlength="50"></label>
      <label class="field">Стоимость от, ₽<input name="price" type="number" value="${Number(String(creator.price).replace(/\D/g,""))}" required min="1" max="10000000"></label>
    </div>`:""}
    <label class="field">${personal?"О себе":"О компании"}
      <textarea name="description" rows="4" maxlength="450" required>${e(personal?creator.tone:company.description)}</textarea></label>
    <p role="status"></p><div class="button-row"><button class="btn" type="submit">Сохранить</button>
    <button class="btn secondary" type="button" data-cancel>Отмена</button></div>
  </form></dialog>`;
}

export function workEditor(person) {
  return `<button type="button" class="btn secondary" data-work-add>${icon("plus")}Добавить работу</button>
    <dialog id="work-editor"><form class="form"><h2>Новая работа</h2>
    <label class="field">Название<input name="title" maxlength="70" required placeholder="Например, обзор кофейни"></label>
    <label class="field">Формат и результат<input name="summary" maxlength="120" required placeholder="Видео · 18 тыс. просмотров"></label>
    <label class="photo-input">${icon("image")}Загрузить обложку<input name="cover" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required></label>
    <p role="status">Фото сохранится на этом устройстве.</p>
    <div class="button-row"><button class="btn" type="submit">Добавить</button><button class="btn secondary" type="button" data-cancel>Отмена</button></div>
    </form></dialog>
    ${(person.uploads || []).map(work=>`<button type="button" class="work-remove" data-remove-work="${e(work.id)}">${icon("close",{size:16})}Удалить «${e(work.title)}»</button>`).join("")}`;
}

export function bindProfileEditor(router) {
  const creator = getBlogger(demoCreatorId);
  const isCreator = getState().currentRole==="blogger";
  const update = patch => {
    const state=getState();
    if (getBlogger(demoCreatorId)?.id!==creator.id || state.currentRole!=="blogger") return;
    setState({
      bloggers:state.bloggers.map(b=>b.id===creator.id?{...b,...patch}:b),
      user:{...state.user,name:patch.displayName || state.user.name},
    });
  };
  document.querySelectorAll("[data-cancel]").forEach(button=>button.onclick=()=>button.closest("dialog").close());
  const editor=document.querySelector("#profile-editor");
  document.querySelector("[data-profile-edit]").onclick=()=>editor.showModal();
  editor.querySelector("[name=portrait]")?.addEventListener("change",event=>{
    editor.querySelector(".photo-input span").textContent=event.target.files[0]?.name || "Изменить портрет";
  });
  editor.querySelector("form").onsubmit=async event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const name=data.get("display").trim(),description=data.get("description").trim();
    if (!name || !description || isCreator && !data.get("city").trim()) {
      editor.querySelector("[role=status]").textContent="Заполните все поля.";
      return;
    }
    try {
      if (isCreator) {
        const file=data.get("portrait");
        const portrait=file?.size?await localPhoto(file):creator.portrait;
        if (!editor.isConnected || !editor.open) return;
        update({portrait,displayName:name,city:data.get("city").trim(),tone:description,price:`от ${Number(data.get("price")).toLocaleString("ru-RU")} ₽`});
      } else {
        const state=getState();
        setState({
          company:{...state.company,name,description},user:{...state.user,company:name},
          companies:state.companies.map(c=>c.id===state.company.id?{...c,name,description}:c),
        });
      }
      editor.close();
      router.replace("/profile");
    } catch (error) {editor.querySelector("[role=status]").textContent=storageMessage(error);}
  };
  if (!isCreator) return;
  const dialog=document.querySelector("#work-editor");
  document.querySelector("[data-work-add]").onclick=()=>dialog.showModal();
  const form=dialog.querySelector("form");
  const info=dialog.querySelector("[role=status]");
  form.elements.cover.onchange=()=>{info.textContent=form.elements.cover.files[0]?.name || "Выберите обложку.";};
  form.onsubmit=async event=>{
    event.preventDefault();
    const fields=new FormData(form);
    const submit=form.querySelector("[type=submit]");
    submit.disabled=true;
    try {
      const title=fields.get("title").trim(),meta=fields.get("summary").trim();
      if (!title || !meta) throw new Error("Заполните название и описание.");
      const image=await localPhoto(fields.get("cover"));
      if (!dialog.open || !dialog.isConnected) return;
      const work={title,meta,image,id:crypto.randomUUID()};
      update({uploads:[work,...(creator.uploads || [])]});
      dialog.close();
      router.replace("/profile");
    } catch(error) {info.textContent=storageMessage(error);}
    finally {submit.disabled=false;}
  };
  document.querySelectorAll("[data-remove-work]").forEach(button=>button.onclick=()=>{
    if (!window.confirm("Удалить выбранную работу из портфолио?")) return;
    update({uploads:creator.uploads.filter(work=>work.id!==button.dataset.removeWork)});
    router.replace("/profile");
  });
}
