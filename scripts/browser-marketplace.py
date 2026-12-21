from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import os
out=Path(os.environ.get('VBLOGE_QA_OUTPUT','qa-artifacts'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 page.set_default_timeout(4500)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 base=os.environ.get('VBLOGE_QA_URL','http://127.0.0.1:5174').rstrip('/')+'/#/'
 def go(route):
  page.goto(base+route);page.wait_for_timeout(130)
 def role(value):
  go('home');page.locator('[data-role-switch='+value+']').click();page.wait_for_timeout(150)
 def data():return page.evaluate("JSON.parse(localStorage.getItem('vbloge.store'))")
 go('home');role('buyer')
 go('campaigns');page.locator('a[href="#campaign-create"]').first.click()
 page.select_option('[name=visibility]','open')
 page.fill('#campaign-title','Открытая кампания QA')
 for _ in range(4):page.locator('[data-wizard-next]').click()
 page.locator('[data-wizard-submit]').click()
 page.wait_for_url('**/#/campaigns/campaign-*')
 cid=page.url.split('/')[-1]
 page.locator('[data-recruit=published]').click()
 page.wait_for_selector('[data-recruit=paused]')
 role('blogger');go('marketplace')
 page.fill('[name=search]','Открытая кампания QA')
 assert page.locator('.market-card').count()==1
 page.locator('[data-apply-link]').click()
 page.wait_for_selector('#apply-sheet[open]')
 page.locator('[data-draft-reply]').click()
 deadline=next(c['deadline'] for c in data()['campaigns'] if c['id']==cid)
 page.fill('[name=availability]',deadline)
 page.locator('[data-apply-form] button[type=submit], [data-apply-form] button:not([type])').click()
 page.wait_for_url('**/#/marketplace/applications')
 assert 'Отправлен' in page.locator('.market-app').inner_text()
 page.reload();page.wait_for_selector('.market-app')
 aid=next(a['id'] for a in data()['applications'] if a['campaignId']==cid)
 role('buyer');go('campaigns/'+cid)
 page.locator('[data-compare]').check();assert 'Сравнение авторов' in page.locator('[data-comparison]').inner_text()
 page.locator('[data-response=shortlist]').click();page.wait_for_timeout(150)
 page.locator('.market-app summary').click()
 page.locator('[data-app-message] input').fill('Согласуем кадры в чате.')
 page.locator('[data-app-message] button').click();page.wait_for_timeout(150)
 assert 'Согласуем кадры в чате.' in page.locator('.discussion-stream').inner_text()
 assert page.locator('[data-app-message] input').input_value()==""
 page.locator('[data-response=accept][data-id="'+aid+'"]').click()
 page.wait_for_url('**/#/deals/*')
 deal=next(d for d in data()['deals'] if d.get('applicationId')==aid)
 assert data()['messages'][deal['chatId']][0]['text']=='Согласуем кадры в чате.'
 page.locator('[data-primary-action=pay]').click();page.wait_for_timeout(130)
 role('blogger');go('deals/'+deal['id'])
 page.locator('[data-primary-action=materials]').click()
 page.fill('#material-form [name=title]','Креатив для кампании')
 page.fill('#material-form [name=url]','https://example.com/creative')
 page.locator('#material-form button[type=submit]').click();page.wait_for_timeout(130)
 page.locator('[data-primary-action=report]').click()
 page.fill('#deal-report-form [name=publicationUrl]','https://example.com/post')
 page.locator('#deal-report-form button[type=submit]').click();page.wait_for_timeout(130)
 role('buyer');go('deals/'+deal['id'])
 page.locator('[data-primary-action=approve-report]').click();page.wait_for_timeout(150)
 page.locator('[data-primary-action=release]').click();page.wait_for_timeout(150)
 page.locator('[data-primary-action=review]').click()
 page.fill('#deal-review','Спасибо за работу')
 page.locator('#review-form button[type=submit]').click();page.wait_for_timeout(150)
 assert any(r['dealId']==deal['id'] for r in data()['reviews'])
 print('PASS open wizard → publish → search → template → submit/reload → compare → shortlist → message → accept → creative → report → demo payment → review',flush=True)
 issues=[];count=0
 for value in ['buyer','blogger']:
  role(value)
  for width in [375,390,430,768,1280,1440]:
   page.set_viewport_size({'width':width,'height':900})
   for route in ['home','campaigns','campaigns/liquid-market-cafe','bloggers','bloggers/mila-fresh','invitations','deals','deals/'+deal['id'],'chat','chat/'+deal['chatId'],'ai','ai-manager','profile','company','stats','calendar','wallet','notifications','settings','favorites','about','dev','auth','role','marketplace','marketplace/applications']:
    go(route);count+=1
    if page.evaluate('document.documentElement.scrollWidth>innerWidth+1'):issues.append([value,width,route,'overflow'])
    if page.locator('img').evaluate_all('els=>els.some(e=>e.complete&&e.naturalWidth===0)'):issues.append([value,width,route,'image'])
    if width in [390,1440] and route in ['home','marketplace','campaigns/liquid-market-cafe','deals/'+deal['id']]:
     page.evaluate('document.fonts.ready');page.screenshot(path=str(out/f'{value}-{route.split("/")[0]}-{width}.png'))
   print(value,width,'checked',flush=True)
 (out/'qa.json').write_text(json.dumps(dict(checks=count,issues=issues,errors=errors),ensure_ascii=False,indent=2))
 print(count,issues,errors,flush=True)
 assert not issues and not errors
