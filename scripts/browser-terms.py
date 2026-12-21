"""Discuss an application through notifications before opening a deal."""
from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright, expect

out = Path(os.environ.get("VBLOGE_QA_OUTPUT", "qa-artifacts"))
out.mkdir(parents=True, exist_ok=True)
base = os.environ.get("VBLOGE_QA_URL", "http://127.0.0.1:5174").rstrip("/")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width":360,"height":800}, is_mobile=True, has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    find = page.locator

    def go(path):
        page.goto(base+"/#/"+path)
        page.wait_for_timeout(240)

    def state():
        return page.evaluate("JSON.parse(localStorage['vbloge.store'])")

    def snapshot(name):
        page.wait_for_timeout(200)
        page.screenshot(path=out/(name+".png"))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    def open_notice(actor):
        go("home")
        find("[data-switch-demo]").click()
        find('.demo-picker [data-demo-person="'+actor+'"]').click()
        go("notifications")
        find('[data-stream=fresh]').click()
        new = find('[data-notice-stream=fresh] .action-center-card')
        new.filter(has_text="Новое сообщение по отклику").first.click()
        expect(field).to_be_visible()

    go("campaigns/liquid-market-cafe")
    card = find("[data-application-card]").first
    aid = card.get_attribute("data-application-card")
    actor = next(a["bloggerId"] for a in state()["applications"] if a["id"]==aid)
    card = find('[data-application-card="'+aid+'"]')
    card.locator("summary").click()
    field = card.locator("[name=message]")
    first = "Сможем провести съёмку до открытия кофейни?"
    second = "Да, давайте в 8 утра. Подготовлю сценарий заранее."
    field.fill(first)
    page.reload()
    expect(field).to_have_value(first)
    card.locator("form button").click()
    expect(card.locator(".discussion-stream")).to_contain_text(first)
    open_notice(actor)
    expect(field).to_have_value("")
    field.fill(second)
    card.locator("form button").click()
    expect(card.locator(".discussion-stream .message.mine")).to_have_text(re.compile("Да, давайте"))
    snapshot("negotiation")
    open_notice("buyer")
    expect(card.locator(".discussion-stream")).to_contain_text(second)
    card.locator("[data-response=accept]").click()
    find("#workflow-activity a[href^='#/chat/']").first.click()
    expect(find(".chat-messages")).to_contain_text(first)
    expect(find(".chat-messages")).to_contain_text(second)
    snapshot("negotiation-in-deal")
    find("[name=message]").fill("Согласовано. Встречаемся в 8!")
    find(".send-chat").click()
    find("[data-chat-menu]").click()
    find("#chat-menu [data-demo-person]").click()
    expect(find(".message").last).not_to_have_class(re.compile("mine"))
    assert not errors,errors
    print("PASS application draft, notification deep links in both roles, discussion and deal continuity")
    browser.close()
