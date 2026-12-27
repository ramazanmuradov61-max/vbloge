import { demoCreatorId, getState } from "../store.js";
import { aiDraftService, draftModes } from "../services/aiDraftService.js";
import { escapeHtml } from "../components/ui.js";
import { icon } from "../components/icons.js";

export const aiView = {
  title: "AI-редактор",
  render() {
    const state = getState(), role = state.currentRole === "blogger" ? "blogger" : "buyer";
    const campaign = aiDraftService.context(role);
    const selectedMode = sessionStorage.getItem("vbloge.aiMode");
    const mode = draftModes[selectedMode]?.roles.includes(role) ? selectedMode : role === "buyer" ? "brief" : "integration";
    const choices = Object.entries(draftModes).filter(([,item])=>item.roles.includes(role));
    const saved = aiDraftService.list(role);
    const campaigns = role === "blogger" ? state.campaigns.filter(c=>state.deals.some(d=>d.campaignId===c.id && d.bloggerId===demoCreatorId)) : state.campaigns;
    return `
      <section class="page writing-workspace">
        <header class="writing-heading">
          <div><p class="eyebrow">Помощник для ${role === "buyer" ? "закупщика" : "автора"}</p><h1>От мысли к интеграции</h1><p class="lead">${role === "buyer" ? "Подготовьте бриф и понятный сценарий для автора." : "Соберите свою подачу и пройдите интеграцию без лишних вопросов."}</p></div>
          <span class="preview-label">Черновик по шаблону</span>
        </header>
        <div class="writing-layout">
          <aside class="writing-setup">
            <form id="draft-form" class="form" aria-label="Контекст для черновика">
              <fieldset class="writing-modes"><legend>Что подготовить</legend>${choices.map(([key,item])=>`<label class="writing-mode"><input type="radio" name="mode" value="${key}" ${key===mode?'checked':''}/><span>${icon(key==='script'?'edit':key==='advice'?'chat':'campaigns',{size:18})}<strong>${item.title}</strong><small>${item.hint}</small></span></label>`).join("")}</fieldset>
              <div class="field"><label for="draft-campaign">Контекст кампании</label><select id="draft-campaign" name="campaignId"><option value="">Своя идея</option>${campaigns.map(c=>`<option value="${escapeHtml(c.id)}" ${c.id===campaign?.id?'selected':''}>${escapeHtml(c.title)}</option>`).join("")}</select></div>
              <div class="field"><label for="draft-product">Что рекламируем</label><input id="draft-product" name="product" maxlength="160" value="${escapeHtml(campaign?.title || '')}" placeholder="Например, новая линейка ухода" required/></div>
              <div class="field"><label for="draft-goal">Какой результат нужен</label><textarea id="draft-goal" name="goal" rows="2" maxlength="500" placeholder="Познакомить с продуктом и привести людей на сайт" required>${escapeHtml(campaign?.goal || '')}</textarea></div>
              <div class="field"><label for="draft-audience">Для кого</label><input id="draft-audience" name="audience" maxlength="500" placeholder="Кто смотрит, что ему важно" required/></div>
              <div class="writing-two-fields"><div class="field"><label for="draft-platform">Площадка</label><select id="draft-platform" name="platform">${['VK Видео','Telegram','YouTube','VK Клипы / YouTube Shorts'].map(value=>`<option ${String(campaign?.platform).includes(value)?'selected':''}>${value}</option>`).join('')}</select></div><div class="field"><label for="draft-tone">Подача</label><select id="draft-tone" name="tone"><option>Естественно</option><option>Экспертно</option><option>Энергично</option></select></div></div>
              <div class="field" data-question-field ${mode==='advice'?'':'hidden'}><label for="draft-question">С чем помочь</label><textarea id="draft-question" name="question" rows="3" maxlength="2000" placeholder="Например: бренд просит переснять ролик. Как согласовать правки?" ${mode==='advice'?'required':''}></textarea></div>
              <details class="writing-extra"><summary>Сообщение, ограничения и сроки</summary><div class="form">
                <div class="field"><label for="draft-message">Главный тезис</label><textarea id="draft-message" name="message" maxlength="1000" placeholder="Одно подтвержденное преимущество продукта"></textarea></div>
                <div class="field"><label for="draft-cta">Что сделать зрителю</label><input id="draft-cta" name="cta" maxlength="500" placeholder="Перейти по ссылке и узнать подробнее"/></div>
                <div class="field"><label for="draft-restrictions">Ограничения бренда</label><textarea id="draft-restrictions" name="restrictions" maxlength="2000" rows="3">${escapeHtml(campaign?.requirements || '')}</textarea></div>
                <div class="writing-two-fields"><div class="field"><label for="draft-duration">Длина видео</label><select id="draft-duration" name="duration"><option value="15">15 секунд</option><option value="30" selected>30 секунд</option><option value="60">60 секунд</option></select></div><div class="field"><label for="draft-deadline">Публикация</label><input id="draft-deadline" name="deadline" type="date" value="${/^\d{4}-\d{2}-\d{2}$/.test(campaign?.deadline)?campaign.deadline:''}"/></div></div>
              </div></details>
              <button class="btn writing-generate" type="submit">Подготовить черновик ${icon('arrow',{size:17})}</button>
              <p class="writing-note">Предпросмотр собирает структуру по вашим данным. Проверьте факты и адаптируйте текст перед публикацией.</p>
            </form>
            <details class="writing-recent"><summary>Мои черновики <span>${saved.length}</span></summary><div data-draft-history>${saved.map(d=>`<div class="saved-draft-row"><button type="button" data-load-draft="${escapeHtml(d.id)}"><strong>${escapeHtml(d.title)}</strong><small>${new Date(d.updatedAt || d.createdAt).toLocaleDateString('ru')}</small></button><button class="icon-button" type="button" data-delete-draft="${escapeHtml(d.id)}" aria-label="Удалить черновик">${icon('close',{size:16})}</button></div>`).join('') || '<p class="writing-note">Подготовленные тексты сохранятся здесь.</p>'}</div></details>
            <a class="writing-plan-link" href="#/ai-manager">План и рекомендации по кампаниям ${icon('arrow',{size:16})}</a>
          </aside>
          <section class="writing-document" aria-label="Предпросмотр документа" tabindex="-1">
            <div class="writing-empty" data-writing-empty><span class="writing-document-icon">${icon('edit',{size:28})}</span><p class="eyebrow">Ваш следующий материал</p><h2>Хорошая интеграция<br/>начинается с ясной мысли.</h2><p>Опишите продукт, аудиторию и цель.<br/> Здесь появится документ, с которым можно работать.</p><ol><li><span>01</span>Соберите контекст</li><li><span>02</span>Получите структуру</li><li><span>03</span>Добавьте свой голос</li></ol></div>
            <div data-draft-output hidden>
              <div class="document-toolbar"><span class="document-status">Черновик · можно редактировать</span><button class="icon-button" type="button" data-copy-draft aria-label="Копировать весь документ">${icon('paperclip',{size:18})}</button></div>
              <h2 class="document-title" data-draft-title></h2><p class="document-caption" data-draft-caption></p>
              <div class="document-sections" data-draft-sections></div>
              <footer class="document-actions"><button class="btn" type="button" data-save-draft>Сохранить</button><button class="btn secondary" type="button" data-download-draft>Скачать .txt</button><button class="btn secondary" type="button" data-apply-draft hidden>Добавить в ТЗ кампании</button></footer>
            </div>
            <p class="writing-feedback" role="status" aria-live="polite" data-draft-feedback></p>
          </section>
        </div>
        <dialog class="draft-apply-dialog"><h2>Обновить ТЗ кампании?</h2><p>Проверьте текст перед подтверждением. Предыдущая версия ТЗ сохранится в кампании.</p><label for="apply-mode">Как добавить</label><select id="apply-mode"><option value="replace">Заменить ТЗ</option><option value="append">Добавить к текущему ТЗ</option></select><details><summary>Текущее ТЗ</summary><pre data-apply-before></pre></details><details open><summary>Новый документ</summary><pre data-apply-preview></pre></details><p class="lead" data-apply-campaign></p><div class="button-row"><button class="btn" type="button" data-confirm-apply>Обновить ТЗ</button><button class="btn secondary" type="button" data-cancel-apply>Отмена</button></div></dialog>
      </section>`;
  },
  mount({ router }) {
    const role = getState().currentRole === 'blogger' ? 'blogger' : 'buyer';
    const form = document.querySelector('#draft-form');
    const feedback = document.querySelector('[data-draft-feedback]');
    const output = document.querySelector('[data-draft-output]');
    let draft = null, dirty = false;
    const key = `vbloge.aiInput.${role==="blogger" && demoCreatorId!=="mila-fresh" ? demoCreatorId : role}`;
    const context = sessionStorage.getItem('vbloge.aiCampaign');
    try {
      const saved=JSON.parse(sessionStorage.getItem(key) || '{}');
      if(!context || saved.campaignId === context) Object.entries(saved).forEach(([name,value])=>{if(form.elements[name] && name!=='mode')form.elements[name].value=value;});
    } catch { sessionStorage.removeItem(key); }
    sessionStorage.removeItem('vbloge.aiCampaign');
    const remember = () => sessionStorage.setItem(key,JSON.stringify(Object.fromEntries(new FormData(form))));
    const updateMode = () => {
      const advice=form.elements.mode.value==='advice';
      document.querySelector('[data-question-field]').hidden=!advice;
      form.elements.question.required=advice;
      sessionStorage.setItem('vbloge.aiMode',form.elements.mode.value);
    };
    const refreshHistory = () => {
      const saved=aiDraftService.list(role);
      document.querySelector('.writing-recent > summary > span').textContent=String(saved.length);
      document.querySelector('[data-draft-history]').innerHTML=saved.map(d=>`<div class="saved-draft-row"><button type="button" data-load-draft="${escapeHtml(d.id)}"><strong>${escapeHtml(d.title)}</strong><small>${new Date(d.updatedAt || d.createdAt).toLocaleDateString('ru')}</small></button><button class="icon-button" type="button" data-delete-draft="${escapeHtml(d.id)}" aria-label="Удалить черновик">${icon('close',{size:16})}</button></div>`).join('') || '<p class="writing-note">Подготовленные тексты сохранятся здесь.</p>';
    };
    const readDocument = () => {
      if(!draft)return null;
      draft.sections=[...document.querySelectorAll('[data-draft-section]')].map((node,index)=>({...draft.sections[index],text:node.value}));
      return draft;
    };
    const fit = node => {node.style.height='auto';node.style.height=`${node.scrollHeight+2}px`;};
    const show = value => {
      draft=structuredClone(value);dirty=false;
      output.hidden=false;document.querySelector('[data-writing-empty]').hidden=true;
      document.querySelector('[data-draft-title]').textContent=draft.title;
      const campaign=getState().campaigns.find(c=>c.id===draft.campaignId);
      document.querySelector('[data-draft-caption]').textContent=`${draft.input.platform} · ${draft.input.tone}${campaign?' · '+campaign.title:''}`;
      document.querySelector('[data-draft-sections]').innerHTML=draft.sections.map((s,index)=>`<section class="document-section"><label for="draft-section-${index}"><span>${String(index+1).padStart(2,'0')}</span>${escapeHtml(s.title)}</label><textarea id="draft-section-${index}" data-draft-section="${index}" aria-label="${escapeHtml(s.title)}" spellcheck="true">${escapeHtml(s.text)}</textarea></section>`).join('');
      document.querySelector('[data-apply-draft]').hidden=!(role==='buyer' && draft.mode==='brief' && campaign);
      requestAnimationFrame(()=>document.querySelectorAll('[data-draft-section]').forEach(fit));
      feedback.textContent='';
    };
    form.addEventListener('change',event=>{
      if(event.target.name==='campaignId') {
        const c=getState().campaigns.find(c=>c.id===event.target.value);
        if(c){form.elements.product.value=c.title;form.elements.goal.value=c.goal || c.description || '';form.elements.restrictions.value=c.requirements || '';form.elements.deadline.value=/^\d{4}-\d{2}-\d{2}$/.test(c.deadline)?c.deadline:'';const platform=[...form.elements.platform.options].find(o=>String(c.platform).includes(o.value));if(platform)form.elements.platform.value=platform.value;}
      }
      updateMode();remember();
    });
    form.addEventListener('input',remember);updateMode();
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(dirty && !window.confirm('В черновике есть изменения. Подготовить новую версию?'))return;
      try {const value=aiDraftService.generate({...Object.fromEntries(new FormData(form)),role});aiDraftService.save(value);show(value);remember();refreshHistory();feedback.textContent='Черновик подготовлен и сохранен. Можно отредактировать любой раздел.';document.querySelector('.writing-document').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}
      catch(error){feedback.textContent=error.message;}
    });
    document.querySelector('[data-draft-sections]').addEventListener('input',event=>{if(event.target.matches('textarea')){dirty=true;fit(event.target);aiDraftService.save(readDocument());refreshHistory();feedback.textContent='Изменения сохранены.';dirty=false;}});
    document.querySelector('[data-save-draft]').addEventListener('click',()=>{if(!draft)return;aiDraftService.save(readDocument());dirty=false;refreshHistory();feedback.textContent='Черновик сохранен.';});
    document.querySelector('[data-copy-draft]').addEventListener('click',async()=>{
      if(!draft)return;const text=aiDraftService.text(readDocument());
      try {await navigator.clipboard.writeText(text);feedback.textContent='Документ скопирован.';}
      catch {const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select();const copied=document.execCommand('copy');area.remove();feedback.textContent=copied?'Документ скопирован.':'Копирование недоступно. Скачайте документ или скопируйте текст разделов.';}
    });
    document.querySelector('[data-download-draft]').addEventListener('click',()=>{if(!draft)return;const url=URL.createObjectURL(new Blob([aiDraftService.text(readDocument())],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`vbloge-${draft.mode}.txt`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);feedback.textContent='Документ подготовлен к скачиванию.';});
    const dialog=document.querySelector('.draft-apply-dialog');
    document.querySelector('[data-apply-draft]').addEventListener('click',()=>{document.querySelector('[data-apply-campaign]').textContent=getState().campaigns.find(c=>c.id===draft?.campaignId)?.title || '';document.querySelector("[data-apply-before]").textContent=getState().campaigns.find(c=>c.id===draft?.campaignId)?.requirements || "ТЗ пока нет";document.querySelector("[data-apply-preview]").textContent=aiDraftService.text(readDocument());dialog.showModal();});
    document.querySelector('[data-cancel-apply]').addEventListener('click',()=>dialog.close());
    document.querySelector('[data-confirm-apply]').addEventListener('click',()=>{try{const c=aiDraftService.applyToCampaign(readDocument(),document.querySelector("#apply-mode").value);aiDraftService.save(draft);dirty=false;dialog.close();feedback.replaceChildren(document.createTextNode('ТЗ обновлено. '));const a=document.createElement('a');a.href=`#/campaigns/${c.id}`;a.textContent='Открыть кампанию';feedback.append(a);}catch(error){dialog.close();feedback.textContent=error.message;}});
    document.querySelector('[data-draft-history]').addEventListener('click',event=>{
      const load=event.target.closest('[data-load-draft]'), remove=event.target.closest('[data-delete-draft]');
      if(load){const d=aiDraftService.list(role).find(d=>d.id===load.dataset.loadDraft);if(d)show(d);}
      if(remove){const removed=aiDraftService.list(role).find(d=>d.id===remove.dataset.deleteDraft);aiDraftService.remove(remove.dataset.deleteDraft);if(draft?.id===remove.dataset.deleteDraft){draft=null;output.hidden=true;document.querySelector('[data-writing-empty]').hidden=false;}refreshHistory();feedback.textContent='Черновик удален. ';const undo=document.createElement('button');undo.className='btn ghost';undo.textContent='Вернуть';undo.addEventListener('click',()=>{if(removed)aiDraftService.save(removed);refreshHistory();feedback.textContent='Черновик восстановлен.';});feedback.append(undo);}
    });
    // Restore only this role's latest document; cross-role drafts stay separate.
    const latest=aiDraftService.list(role)[0];if(latest && (!context || latest.campaignId===context))show(latest);
    window.vblogeDraftController?.abort();const controller=new AbortController();window.vblogeDraftController=controller;
    window.addEventListener('beforeunload',event=>{if(dirty){aiDraftService.save(readDocument());dirty=false;}},{signal:controller.signal});
  },
};
