from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,os
from datetime import date, timedelta
deadline=(date.today()+timedelta(days=14)).isoformat()
ROOT=Path(os.environ.get('VBLOGE_QA_OUTPUT','qa-artifacts'));ROOT.mkdir(parents=True,exist_ok=True)
BASE=os.environ.get('VBLOGE_QA_URL','http://127.0.0.1:5174').rstrip('/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':390,'height':844},accept_downloads=True,permissions=['clipboard-read','clipboard-write'])
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def go(r):page.goto(BASE+'/#/'+r);page.wait_for_timeout(500)
 def state():return page.evaluate("JSON.parse(localStorage.getItem('vbloge.store'))")
 def role(r):
  go('home');page.locator(f'[data-role-switch="{r}"]').click();page.wait_for_timeout(500)
 def stage(n):assert next(d for d in state()['deals'] if d['id']==deal)['stageIndex']==n
 go('auth');page.locator('#demo-login').click();page.wait_for_timeout(300);page.locator('[data-role="buyer"]').click();page.wait_for_timeout(500)
 # Catalog filtering, keyboard panel close and history scroll restoration.
 go('bloggers');page.locator('.catalog-filter-panel summary').click();page.select_option('[name="city"]','Махачкала');page.keyboard.press('Escape');assert not page.locator('.catalog-filter-panel').evaluate('(e)=>e.open')
 visible=page.locator('.creator-card:visible');assert visible.count()>1
 target=visible.last.locator('.creator-portrait');target.scroll_into_view_if_needed();y=page.evaluate('scrollY');target.click();page.wait_for_timeout(600);page.go_back();page.wait_for_timeout(600);assert page.locator('[name="city"]').input_value()=='Махачкала';assert abs(page.evaluate('scrollY')-y)<10,(page.evaluate('scrollY'),y)
 page.locator('.catalog-filter-panel summary').click();page.fill('[name="budget"]','1');page.keyboard.press('Escape');assert page.locator('[data-catalog-empty]').is_visible();page.locator('[data-catalog-empty] [data-reset-filters]').click();assert page.locator('.creator-card:visible').count()==20
 print('PASS catalog filters/history',flush=True)
 # Campaign wizard creates a complete saved draft.
 go('campaigns');page.locator('a[href="#campaign-create"]').first.click();page.fill('#campaign-title','Кофейня «Двор»: завтраки в Махачкале');page.locator('[data-wizard-step="1"] details summary').click();page.fill('#campaign-platform','Telegram');page.locator('[data-wizard-next]').click();page.fill('#campaign-goal','Привести гостей на завтрак');page.locator('[data-wizard-step="2"] details summary').click();page.fill('#campaign-requirements','Показать утренний сет. Без обещаний скидок.');page.locator('[data-wizard-next]').click();page.fill('#campaign-budget','35000');page.fill('#campaign-deadline',deadline);page.reload();page.wait_for_timeout(500);page.locator('#campaign-create').evaluate('(e)=>e.open=true');assert page.locator('#campaign-budget').input_value()=='35000';assert page.locator('#campaign-deadline').input_value()==deadline;assert page.locator('#campaign-platform').input_value()=='Telegram'
 for _ in range(4):page.locator('[data-wizard-next]').click()
 page.locator('[data-wizard-submit]').click();page.wait_for_timeout(1000);campaign=state()['campaigns'][0]['id']
 print('PASS wizard reload',flush=True)
 # Contextual AI, edited draft survives reload, copy/download and confirmed append.
 go('campaigns/'+campaign);page.locator('#campaign-brief summary').click();page.locator('[data-ai-campaign]').click();page.wait_for_timeout(500);page.fill('[name="audience"]','Жители Махачкалы 20–35, интересуются кофе');page.locator('.writing-generate').click();page.wait_for_timeout(300);page.locator('[data-draft-section="0"]').fill('Рассказать о завтраках кофейни «Двор» в Махачкале. Снять реальный визит.');page.reload();page.wait_for_timeout(500);assert 'реальный визит' in page.locator('[data-draft-section="0"]').input_value();page.locator('[data-copy-draft]').click();page.wait_for_timeout(200);assert 'скопирован' in page.locator('[data-draft-feedback]').inner_text()
 with page.expect_download() as dl:page.locator('[data-download-draft]').click()
 dl.value.save_as(ROOT/'scenario-brief.txt');page.locator('[data-apply-draft]').click();assert page.locator('[data-apply-preview]').is_visible();page.select_option('#apply-mode','append');page.locator('[data-confirm-apply]').click();assert 'реальный визит' in next(c for c in state()['campaigns'] if c['id']==campaign)['requirements']
 page.screenshot(path=str(ROOT/'ai-with-brief-390.png'),full_page=True)
 print('PASS AI edit/reload/copy/export/apply',flush=True)
 # Intersecting filters, correct profile and idempotent offer retries.
 go('bloggers');page.fill('[name="query"]','Мила');page.locator('.catalog-filter-panel summary').click();page.select_option('[name="city"]','Махачкала');page.select_option('[name="niche"]','Лайфстайл');page.select_option('[name="platform"]','Telegram');page.select_option('[name="format"]','Видео');page.fill('[name="budget"]','200000');page.keyboard.press('Escape');assert page.locator('.creator-card:visible').count()==1;page.locator('.creator-card:visible .creator-portrait').click();page.wait_for_timeout(500)
 def offer():
  page.locator('#open-invite').click();page.select_option('#invite-campaign',campaign);page.locator('#invite-form button[type="submit"]').click();page.wait_for_timeout(300)
 offer();inv=next(i for i in state()['invitations'] if i['campaignId']==campaign);go('bloggers/mila-fresh');page.reload();page.wait_for_timeout(500);offer();assert len([i for i in state()['invitations'] if i['campaignId']==campaign])==1
 print('PASS offer retry',flush=True)
 # Accept, pay simulation, creator chat and result submission.
 role('blogger');go('invitations');page.locator(f'[data-accept="{inv["id"]}"]').click();page.wait_for_timeout(500);deal=page.url.split('/')[-1];stage(1)
 role('buyer');go('deals/'+deal);assert 'демо' in page.locator('.workflow-current').inner_text().lower();page.locator('[data-primary-action="pay"]').click();page.wait_for_timeout(500);stage(2)
 role('blogger');go('deals/'+deal);page.locator('[data-primary-action="materials"]').click();page.fill('#material-form [name="title"]','Креатив: утренний визит');page.fill('#material-form [name="url"]','https://example.com/creative');page.locator('#material-form button[type="submit"]').click();page.wait_for_timeout(500);stage(3)
 chat=next(d for d in state()['deals'] if d['id']==deal)['chatId'];go('chat/'+chat);page.fill('[data-chat-form] [name="message"]','Сценарий согласован, отправляю результат.');page.locator('[aria-label="Отправить сообщение"]').click();page.wait_for_timeout(500);page.reload();page.wait_for_timeout(400);assert 'Сценарий согласован' in page.locator('.chat-messages').inner_text()
 go('deals/'+deal);page.locator('[data-primary-action="report"]').click();page.fill('#deal-report-form [name="publicationUrl"]','https://example.com/result-v1');page.fill('#deal-report-form [name="reach"]','12000');page.fill('#deal-report-form [name="comment"]','Первая версия результата');page.locator('#deal-report-form button[type="submit"]').click();page.wait_for_timeout(500);stage(4)
 role('buyer');go('deals/'+deal);page.locator('#workflow-report summary').click();page.locator('[data-report-action="revisions"]').click();page.wait_for_timeout(500);assert next(d for d in state()['deals'] if d['id']==deal)['status']=='Правки'
 role('blogger');go('deals/'+deal);page.locator('[data-primary-action="report"]').click();page.fill('#deal-report-form [name="publicationUrl"]','https://example.com/result-v2');page.fill('#deal-report-form [name="comment"]','Правки внесены');page.locator('#deal-report-form button[type="submit"]').click();page.wait_for_timeout(500);stage(4)
 role('buyer');go('deals/'+deal);page.locator('[data-primary-action="approve-report"]').click();page.wait_for_timeout(500);stage(5);page.locator('[data-primary-action="release"]').click();page.wait_for_timeout(500);stage(6);page.locator('[data-primary-action="review"]').click();page.fill('#deal-review','Автор учел правки и выполнил задачу.');page.locator('#review-form button[type="submit"]').click();page.wait_for_timeout(500);assert len([r for r in state()['reviews'] if r['dealId']==deal and r['fromRole']=='buyer'])==1;page.reload();page.wait_for_timeout(500);assert page.locator('#review-form button[type="submit"]').is_disabled()
 page.screenshot(path=str(ROOT/'completed-flow-390.png'),full_page=True)
 print('PASS full deal/revision/review flow',flush=True)
 # Role-specific AI templates and real keyboard/safe-area proxy checks.
 role('blogger');go('ai');assert 'План интеграции' in page.locator('.writing-modes').inner_text();assert 'Бриф и ТЗ' not in page.locator('.writing-modes').inner_text()
 results=[]
 for width in [360,390,768,1440]:
  page.set_viewport_size({'width':width,'height':900})
  for route in ['home','bloggers','bloggers/mila-fresh','deals/'+deal,'ai','chat/'+chat,'campaigns','profile','invitations','wallet','stats','notifications','calendar','settings']:
   go(route)
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth')
   page.locator('img').evaluate_all("els=>els.forEach(e=>e.loading='eager')");page.wait_for_timeout(120)
   broken=page.locator('img').evaluate_all('els=>els.filter(e=>e.complete&&e.naturalWidth===0).map(e=>e.src)')
   if overflow or broken:results.append({'width':width,'route':route,'overflow':overflow,'broken':broken})
 print('LAYOUT ISSUES',json.dumps(results,ensure_ascii=False));print('JS ERRORS',errors)
 (ROOT/'qa.json').write_text(json.dumps({'flow':'passed','viewports':[360,390,768,1440],'route_checks':56,'layout_issues':results,'page_errors':errors,'limitations':['Real iOS software keyboard and physical safe-area hardware are not emulated by headless Chromium.']},ensure_ascii=False,indent=2))
 assert not results and not errors
 print('PASS: browser full flow, filters/history, drafts/reload, copy/download, offer retry, revision loop, payment simulation, review and 56 route/viewport checks')
 b.close()
