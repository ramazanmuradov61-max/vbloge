# vbloge SPA

[Фаза 4 · Независимый вход, управление авторами и календарь](docs/PHASE4.md)

[Фаза 3 · Авторизация, импорт, восстановление и оценка нагрузки](docs/PHASE3.md)
## Закрытый стенд · Фаза 2

[Открыть приложение](https://vbloge-closed-pilot.gernika7.chatgpt.site/) · [Вход владельца, проверка и ограничения](docs/CLOUD_PILOT.md)

## Самостоятельный маркетплейс и CRM

Серверный пилот от Sites v4 размещён в [commercial](commercial/README.md). Он использует Worker, D1 и R2. В тесте данные общие для трёх раздельных браузерных сессий. Для запуска в Node 24 перейдите в каталог commercial, выполните npm ci и npm run pilot. Встроенный локальный вход предназначен только для синтетических данных. Действующая статическая версия, её маршруты и демо-хранилище сохранены отдельно.

- [Архитектура и базовая версия](docs/CURRENT_ARCHITECTURE.md)
- [Сценарии тестирования](docs/COMMERCIAL_MVP_PLAN.md)
- [Результаты и границы проверок](docs/COMMERCIAL_QA.md)
- [Ограничения запуска](docs/PRODUCTION_BLOCKERS.md)

## Conversations and negotiations

Open **Чаты** or follow `#/chat/chat-nike-mila`. Use the photo icon for shared work and the menu for the campaign, deal, message drafts and demo participant switch. On a phone the conversation takes the full viewport. From 1051 px the inbox stays next to the thread. The header opens the creator for a buyer and campaign details for a creator. The arrow in those destinations returns to the conversation. Tap message text for reply, copy and edit. Editing is limited to your own newly sent text. Tap a quote to reach its original message.

- Search covers people, campaigns, messages and unsent drafts. A text match jumps to the last matching message. Notification links can target specific messages. The inbox remembers filters in the tab. Drafts and read markers are separate for each participant on this browser.
- In the café campaign, expand **Переписка по условиям** on an application. Send a note, switch to its author, open the notification and reply. Accepting carries the conversation into the deal. Application drafts last for this tab.
- From the conversation menu choose **Подготовить сообщение**. The campaign plan uses separate templates by role. Adding the result to the chat preserves unsent text. Review and send it manually.
- The deal and conversation share photos and HTTP(S) links. The deal also has a brief, a report and downloadable text previews based on the current stage. These are sample documents without legal effect. No signature, payment or AI service is connected.
- Conversation helpers live in `assets/js/services/conversationService.js`, with responsive presentation in `assets/css/conversations.css`. The update enriches bundled messages once, leaving custom messages, stored photos and existing route IDs in place. The 24 new local shots use WebP widths of 320, 640 and 960 px with [source credits](assets/images/SOURCES.md).
- With the same setup as Demo Studio run `python scripts/browser-conversations.py` and `python scripts/browser-terms.py`. They cover editing, replies, role isolation, notification links, attachments, download, application handoff, draft restoration and navigation. The chat test checks 360, 375, 390, 430, 768, 1280 and 1440 px, including a reduced-height phone viewport. No physical iPhone test was performed.

## Demo Studio

This release continues the existing Liquid Marketplace version in Sites. Use **Демо** in the header to switch between the buyer and 20 creators in one browser. The creator for the current deal or chat appears first. From **Открытый набор** choose the café campaign, compare the ten applications, accept one and switch to that author in the deal. Reserve funds as the buyer, send a creative and report as the author, then accept the report, simulate payout and leave a review. The invitation path uses the same store and deal rooms.

- The calendar follows actual deal dates. Switch months or pick a day, open the placement and update personal availability in the creator role.
- The profile editor accepts a portrait, pricing, city and bio. Authors can add, inspect and remove portfolio works. Buyers can replace a campaign photo from its detail page. Chat accepts a photo or HTTP(S) link. JPEG, PNG, WebP and AVIF input is resized in the browser, up to 1200 px on the longest edge. Uploads stay in localStorage. Browser quota applies and a failed store write keeps the previous snapshot.
- Per-participant favorites, notification read markers, wallet operations, chat drafts and creator drafts persist on this device. **Демо** changes the simulated identity. It provides no authentication or cross-device synchronization. Avoid personal or confidential data in this preview.
- Wallet activity comes from funded and released deals. The creator balance deducts the demo fee of 7%. Funding, withdrawals and payment release simulate local changes only. Analytics aggregates the visible reports, with no audience deduplication. No external AI, payment, mail or social-network verification provider is connected.
- Assets include 15 additional stock portraits and 32 themed images, with responsive WebP files and JPEG fallbacks. See [photo credits](assets/images/SOURCES.md). The people and social metrics represent fictional demo accounts.
- Run `npm test` and `npm run build`. The browser scripts use Playwright with Chromium at `/usr/bin/chromium`. With `npm start` running, run `python scripts/browser-studio.py`, `python scripts/browser-marketplace.py` and `python scripts/browser-qa.py`. The studio suite covers participant selection, profile and portfolio editing, image sharing, reload, calendar, wallet, notice filters, deal search and reporting. The two workflow suites exercise applications and invitations through acceptance, demo payment and feedback. Browser viewport checks do not reproduce the physical iPhone keyboard or measure hardware frame rates.

The version history below records the earlier design and architecture milestones.

## Liquid Experience & Open Marketplace

The existing static SPA now supports open recruitment alongside direct invitations. Buyers select **Открытая кампания** in the campaign wizard, define slots, a per-creator price limit, total budget, audience and placement criteria, then save a draft. Publish, pause, resume and close recruitment on the campaign detail screen. Editing protects the value and number of placements already committed.

Creators use **Найти рекламу** and **Мои отклики**. The catalog checks the demo creator's eligibility, deadline and remaining capacity. Filters and saved campaigns persist locally. The application sheet collects price, date, platform, message, work samples and a proposed idea. Template assistance is labeled as such. A buyer can compare, shortlist, discuss, approve or reject applications. Acceptance uses the same deal creation function as invitations and carries the agreed price, date, brief and discussion into Deal Room and chat. Slots and spend are calculated from existing deals, including direct invitations. Accepted application IDs are idempotent locally.

The demo seeds nine thematic campaigns and ten applications for the café campaign. Demo Studio makes every creator identity selectable. Existing data is merged additively. Demo reset seeds the market again. Placement limits build on the existing Russia platform rules. Verification filtering requires an explicit verified profile flag. Rankings are local, approximate, and independent of paid placement. Production would need authenticated user identities, server-side authorization and an atomic transaction for admission and spend checks. Payments, AI, data synchronization and creator metrics remain demo.

Liquid Glass components reuse the prior design-system primitives. The Home hero and market banner draw from the blue-to-coral treatment described for Rondesignlab's Hydroflask reel. Glass blur is reserved for floating controls and dialogs with an opaque fallback. The artwork uses CSS perspective, limited floating motion and optional pointer parallax. The existing local Manrope and WebP pack are reused, including distinct covers for the nine campaigns. No new external runtime dependency.

Run `npm test` and `npm run build`. With the app served locally, `python scripts/browser-marketplace.py` runs the open-market lifecycle and the six-width, two-role route matrix. The earlier direct-invitation browser flow remains in `scripts/browser-qa.py`. Playwright and Chromium are required for these two scripts. Physical iPhone keyboard/safe-area behavior and device FPS were not measured.


## Premium Product Rebuild 2026

Earlier branch `premium-rebuild-2026`. Baseline: fetched GitHub main `a7f4005`, retaining previously verified local functionality through `812308b`.

The active presentation layer is now **one design system, two source files**: `assets/css/design-system.css` (tokens, typography, primitives, shell, dialogs and motion) and `assets/css/screens.css` (screen composition). The two legacy files with 13,267 lines / 278,774 bytes of accumulated overrides were removed. Canonical CSS is about 83 KB before compression, a reduction of roughly 70%. There is no new framework, animation runtime or WebGL dependency.

Shared presentation components in `assets/js/components/product.js` now own AppHeader, RoleSwitcher, QuickAction, CampaignCard, BloggerCard, DealCard and ProfileHeader. Existing reusable PremiumHero, AnimatedBottomNav, WorkflowTimeline, PortfolioCard, AIHint, PremiumButton, Modal, BottomSheet, EmptyState and Skeleton APIs remain compatible and use the new canonical styles. `layout.js` remains the AppShell integration point. Router, Store, services, role permissions, migrations, entity IDs and saved localStorage are retained.

New compositions cover Home for both roles, image-led campaign cards and wizard, portrait marketplace and creator profile, deal cards and Deal Room, conversations/chat, personal/company profiles, finance and AI editor. Secondary routes inherit the same foundation. Home's signature is a CSS dimensional coral/glass object with 3px float and optional pointer parallax; typography uses locally hosted Manrope with Cyrillic and SIL OFL. Floating navigation uses a moving View Transition pill, a raised coral action, safe areas and the existing role-aware action sheet. Reduced motion disables nonessential movement.

Ten new Unsplash photos add fashion, cafe, education, technology, automotive, travel and four portrait subjects. Local WebP variants, reserved aspect ratios, fallback frames and source sizes remain in use; credits and license links are in [assets/images/SOURCES.md](assets/images/SOURCES.md) and [assets/fonts/OFL.txt](assets/fonts/OFL.txt). All stock identities and metrics remain visibly demo.

Added working campaign editing with service-level buyer checks; accepted/posted offer terms remain immutable snapshots. Chat now accepts a named material link, persisted with the correct author role, and opens it as a real link. Wallet top-up history opens an inspectable transaction dialog instead of reloading the same screen. The AI score explanation states its inputs and excludes paid promotion. Existing live-provider limitations remain: AI drafts, identity and payment are demonstrations; uploads remain links.

Validation: `npm test`, `npm run check`, `npm run build`, `git diff --check`; full browser lifecycle; 276 route/role/viewport checks at 375/390/430/768/1280/1440 with no detected document overflow, broken loaded images or page errors. Additional browser checks cover campaign edit/reload, chat attachment/reload, wallet dialog/Escape, action sheet keyboard closing, settings persistence, Investor reset, rejection and reduced motion. Real iOS hardware, soft-keyboard performance and device GPU performance are not verified by headless Chromium. Screenshots and QA evidence accompany the release.

Vercel production responded `402 DEPLOYMENT_DISABLED` during this work. A separate private Sites preview hosts the same checked application, leaving the existing Vercel and original Sites deployment unchanged. Root `.openai/hosting.json` retains the original Site identity; only the deployment-only preview checkout has the temporary preview identity. GitHub push/PR status must reflect actual remote permissions.

The sections below record earlier iterations and may refer to retired presentation files.


## Product Blueprint 2026

Product strategy document: [docs/VBLOGE_BLUEPRINT_2026.md](docs/VBLOGE_BLUEPRINT_2026.md).

The blueprint describes vbloge as a mobile operating system for influencer marketing: CRM, marketplace, AI campaign manager, Deal OS, chat, calendar, payments, analytics, and documents in one product.

## Premium Visual System

The premium visual rebuild keeps the existing Store, Router, Service Layer, permissions, demo scenarios, and localStorage flows intact while bringing the product closer to a native mobile workspace.

- Added a shared presentation layer in `assets/js/components/premium.js`: Premium Hero, image thumbnails, profile avatars, status widgets, metric widgets, portfolio cards, AI suggestion cards, animated timeline, and floating navigation.
- Rebuilt Home, campaigns, campaign detail, blogger catalog/profile, deals, Deal Room, chats, and buyer/blogger profile around compact image-led cards and one visible next action.
- Added local optimized media for campaign themes and people. Images reserve their layout with `aspect-ratio`, load lazily outside the first viewport, and fall back to initials when unavailable.
- Mobile navigation is now a floating five-slot widget: Home, Campaigns, a raised contextual create button, Chats, and Profile. The center button opens a role-aware action sheet.
- Deal Room now combines an image-led deal hero, six-stage visual timeline, current step, one primary action, activity, materials, protected payment widget, and one AI hint.
- Motion uses CSS transforms, opacity, and the View Transitions API only. `prefers-reduced-motion` disables nonessential transitions.
- Safe areas, fixed navigation spacing, Russian text wrapping, dates, amounts, and media fallbacks are covered by the shared mobile CSS layer.

No additional UI, animation, or 3D dependencies were introduced; the static bundle remains unchanged in architecture and deployment model.

## Final Premium Polish Pass

The final mobile polish pass keeps the existing product logic intact and consolidates presentation quality across 390px and 430px layouts.

- A fixed typography scale now aligns page titles, section headings, card titles, body copy, secondary text, and status labels across core routes.
- Home received a richer status hero, refined role switcher, denser premium quick actions, calmer attention rows, and stronger active-deal hierarchy.
- Campaigns, deals, chats, buyer/blogger profiles, portfolio media, Deal Room, and payment widgets now share consistent surfaces, image crops, spacing, shadows, and interaction states.
- The floating bottom navigation has a clearer animated active pill, improved translucency, safe-area spacing, press feedback, and a more dimensional center action.
- Motion remains CSS-only, uses short transform/opacity transitions, and respects `prefers-reduced-motion`.
- Local campaign and profile media remain stable, lazy-loaded outside priority content, and protected by deterministic fallbacks.

## Unified Mobile Product Experience

The current interface pass keeps the existing Store, Router, Service Layer, permissions, and workflows while rebuilding the presentation as one mobile product system.

- Four stable primary destinations plus a contextual center action: Home, Campaigns, Chats, and Profile.
- One visual language for navigation, icons, buttons, cards, statuses, disclosures, empty states, and contextual headers.
- Home, campaign creation, blogger selection, Deal OS, chat, AI planning, finance, analytics, company, calendar, invitations, and favorites prioritize one next action.
- Secondary information is progressively disclosed instead of competing with the current task.
- AI appears as one contextual recommendation and remains available through campaign and deal workflows.

## Buyer Journey 2026

VBloge 6.1 focuses on the buyer path without changing Store, Router, Service Layer, or existing business logic.

What changed:

- Buyer dashboard now works as a daily workspace: Smart Hero, Action Center, active campaigns, deadlines, latest messages, and upcoming payouts.
- Campaign creation became a 5-step wizard: product idea, desired result, budget/materials, AI campaign preview, and confirmation.
- AI campaign preview shows title, brief, formats, KPI, risks, budget logic, and recommended bloggers before creation.
- Blogger catalog is optimized for buyer selection: AI Match, price, ER, reach, similar campaigns, reason for recommendation, and a clear Invite CTA.
- Invitation flow now confirms the action in place and suggests the next step: invite three more bloggers.
- Campaign cards show workflow status and progress so the buyer understands where each campaign is in the path.
- Analytics includes a short AI Summary with practical recommendations for the next campaign.

## Product Consistency Review

VBloge 6.1.1 is a product consistency pass. It does not add new features or change architecture; it aligns the existing app into one mobile product experience.

What was reviewed and improved:

- Unified product language around `campaign`, `deal`, `blogger`, `chat`, `report`, and `payment`.
- Removed technical wording from main user flows: visible `Store`, `Public Demo`, `demo` labels, and mixed `РК` terminology were replaced in customer-facing screens.
- CTA hierarchy was tightened: primary actions are reserved for the main next step; secondary navigation is visually quieter.
- Deals list was converted from table-like presentation into mobile cards.
- Empty states now explain what happened and point to the next useful action.
- First launch, role choice, campaigns, blogger profile, invitation flow, Deal OS, chat, analytics, wallet, profile, notifications, and about screens were reviewed for product consistency.

## VBloge 7.0 — Zero Friction Experience

VBloge 7.0 focuses on reducing decision friction in the existing mobile app. Architecture, Store, Router, Service Layer, and business logic remain unchanged.

UX principles:

- One screen should answer one question: what is happening and what to do next.
- Each core screen keeps one primary action; secondary actions are visually quieter.
- AI works as an invisible helper: one recommendation at a time, placed near the relevant workflow.
- Role-first UX keeps buyer and blogger priorities separate.
- Mobile screens favor compact cards, short copy, and smart empty states instead of admin-style panels.

What was simplified:

- Home was reduced to Hero, Quick Actions, Action Center, campaigns/deals, latest messages, and one AI advice block.
- Secondary KPI, payout, deadline, and long AI blocks were removed from the first screen.
- AI Home was simplified into one main recommendation, two signals, short AI scenarios, and an expandable advanced panel.
- Blogger and AI Manager cards now reserve primary buttons for the main next step and use secondary buttons for supporting actions.
- Empty states now explain what happened and point to one useful action.

What became faster:

- The daily next step is visible immediately on Home.
- Buyer can jump to campaign creation or blogger search from the first screen.
- AI no longer competes with the main workflow and exposes one recommendation first.
- Deal, chat, campaign, and profile paths remain available through the existing navigation and internal links.

## VBloge 7.1 - Clean Premium Mobile Design

VBloge 7.1 is a mobile UX/UI cleanup pass. It does not change architecture, Store, Router, Service Layer, or business logic.

What changed:

- The interface was visually quieted: fewer heavy surfaces, softer shadows, tighter spacing, smaller headings, and calmer mobile cards.
- Primary color moved to a restrained coral accent; blue is reserved for AI hints, green for success, amber for warnings, and red for risk.
- Mobile navigation, buttons, role switcher, cards, tabs, status labels, inputs, quick actions, Action Center, AI blocks, Deal Room, and Dev Panel now share one visual language.
- Home, campaigns, campaign detail, blogger profile, deals, Deal Room, chat, AI, AI plan, wallet, notifications, stats, auth, role choice, profile, and Dev Panel were reviewed for mobile clarity.
- Visible technical wording was reduced in user-facing screens: `AI Manager`, `Deal OS`, `Public Demo`, `Store`, `Critical`, `Important`, `Success`, `Info`, `Workflow`, and `РК` are replaced with human product language where shown to users.
- Long buttons, tabs, timeline stages, card titles, and recommendation text now wrap cleanly on 390px and 430px widths.

QA notes:

- Checked key routes on 390px and 430px through Chrome/Playwright.
- No console errors were found during route checks.
- No body or visual horizontal overflow was found after the final pass.
- Reload and role switching were checked on mobile viewport.

## VBloge 8.0 - Cognitive UX & Mobile Simplification

VBloge 8.0 reduces cognitive load without changing architecture, Store, Router, Service Layer, AI logic, routes, Deal OS mechanics, or business logic.

What changed:

- Campaign cards now show only the decision-critical data: title, status, deadline, budget, and next step.
- Blogger cards now answer one question: whether the blogger is worth inviting. The list shows avatar, name, AI Match, price, ER, and one Invite CTA.
- Campaign creation wizard now asks one question per step. Secondary fields are still present, but tucked into progressive disclosure.
- Deal OS keeps all existing actions, but secondary sections like brief, report, participants, payment, and review are collapsed until needed.
- Home, Action Center, AI hints, campaign cards, blogger cards, and Deal OS received tighter typography, shorter text, smaller vertical spacing, and calmer mobile density.
- The campaign creation anchor was fixed so opening the wizard no longer changes the hash route unexpectedly.

QA notes:

- Checked key routes on 390px and 430px through Chrome/Playwright.
- No console errors were found.
- No body or visual horizontal overflow was found.
- Campaign wizard was checked through all 5 steps, including saving to `vbloge.store` and transition to blogger selection.

## VBloge 5.0 - Smart Workflow & Automation

Этап 5.0 переводит продукт из набора экранов в систему управления рекламными интеграциями. Архитектура, Router, Store и существующая бизнес-логика не менялись: новые сценарии работают поверх текущих данных.

Что добавлено:

- `workflowEngine` - вычисляет автоматическое состояние кампаний и сделок: создана, подбор, приглашения, отклики, креатив, согласование, публикация, проверка, оплата, завершение.
- `actionCenterService` - собирает дедлайны, приглашения, сообщения, ожидающие действия, проблемы и AI-рекомендации в единый приоритетный Action Center.
- `automationService` - предлагает автоматизации: напоминание блогеру, проверка публикации, повторное сотрудничество, отзыв после завершения, расширение подбора.
- Главная теперь показывает Smart Hero и максимум четыре быстрых действия, которые меняются по роли и состоянию Store.
- Уведомления переделаны в Action Center с группами `Critical`, `Important`, `Info`, `Success`; каждое событие имеет CTA.
- Deal OS использует Workflow Engine для автоматического timeline и текущего состояния сделки.
- Добавлены reusable smart states: `smartEmptyState`, `smartLoadingState`, `smartErrorState`.
- Добавлены CSS microinteractions для кнопок, карточек, статусов, timeline, hero, chips, tabs и bottom navigation.

Проверочные сценарии:

- Закупщик: создать кампанию -> подобрать блогеров -> пригласить -> открыть Deal OS -> проверить публикацию -> оплата -> отзыв.
- Блогер: получить приглашение -> принять -> загрузить материалы -> отправить отчет -> получить выплату -> оставить отзыв.

## VBloge 4.0 - Deal OS Workflow Redesign

Этап 4.0 переводит Premium Deal Room в центральный workflow-экран продукта. Архитектура, Store, Router, Service Layer и бизнес-логика не менялись.

Что изменилось:

- Сделка стала главным рабочим пространством: Deal Hero, горизонтальный Timeline, Current Step, одна Primary Action, Activity Feed, Materials, Participants и AI Assistant.
- Chat preview и история действий объединены в единую ленту активности сделки: события, сообщения, документы, материалы и AI-рекомендации читаются в одном потоке.
- Primary Action теперь вычисляется по роли, статусу сделки и permissions: пользователь видит только один главный следующий шаг.
- Материалы вынесены из переписки в отдельный блок: ТЗ, документы, ссылки, креативы и demo-файлы остаются на виду.
- Добавлен визуальный countdown и единая логика status colors: gray, blue, orange, green, red.
- Deal Room проверен на `390px` и `430px`: без horizontal overflow, с одним главным CTA и понятным ответственным на каждом этапе.

## VBloge 3.1 - Design System & Premium Mobile UI

Этап 3.1 фокусируется только на визуальной системе и мобильном UX. Архитектура, Store, Router, Service Layer и бизнес-логика сохранены без переписывания.

Что изменилось:

- Полностью удален Spotlight: глобальный поиск из верхней панели, обработчик в `app.js`, CSS и отдельный `searchService`.
- Вместо Spotlight добавлен Smart Hero: один контекстный главный CTA на экране, без пустых контейнеров и декоративных заглушек.
- Главная и каталог кампаний получили единый визуальный центр: Hero, короткие действия, компактные списки и понятные следующие шаги.
- Добавлен общий слой дизайн-токенов в `assets/css/styles.css`: spacing `4/8/12/16/20/24/32`, radius `12/16/20`, shadow `small/medium/large`, motion `150/200/250ms`, типографическая шкала и минимальная палитра.
- Унифицированы карточки, кнопки, chips, badges, status labels, quick actions, списки и нижняя навигация.
- Мобильная типографика стала плотнее: крупные заголовки ограничены, карточки читаются быстрее, вторичный текст визуально легче.
- Цветовая система приведена к спокойному premium SaaS стилю: coral primary, blue для AI, green для success, orange для warning, red для danger, white/light gray для фона и поверхностей.
- Удалены старые визуальные хвосты AI tip/Spotlight, которые занимали первый экран и создавали ощущение заглушки.

Mobile audit:

- Основная проверка ведется на ширинах `390px` и `430px`.
- Критичные маршруты: `#/home`, `#/campaigns`, `#/campaigns/:id`, `#/bloggers/:id`, `#/deals/:id`, `#/chat/:id`, `#/ai`, `#/profile`, `#/wallet`, `#/notifications`, `#/dev`.
- Цель проверки: отсутствие horizontal overflow, пустых блоков, обрезанных заголовков и декоративных контейнеров без действия.

## VBloge 2.0 — Mobile UX Redesign

Этот этап упрощает мобильный интерфейс без смены архитектуры: Store, Router и Service Layer сохранены, бизнес-логика не переписывалась.

UX-принципы:

- На каждом экране пользователь должен за 2–3 секунды понять, где он находится, что происходит и что нажать дальше.
- Главная отвечает на вопрос “что мне сейчас нужно сделать?”.
- AI остается помощником и отдельной вкладкой, а не перегружает dashboard.
- Второстепенные разделы доступны глубже через Главную, Профиль и внутренние экраны.
- Mobile-first важнее desktop-polish на этом этапе.

Новая нижняя навигация:

- Главная
- Кампании
- Чаты
- AI
- Профиль

Что изменилось:

- Главная пересобрана в короткий рабочий экран для ролей Закупщик и Блогер: summary, основные действия, кампании/сделки, дедлайны, последние сообщения и один AI совет дня.
- Добавлен простой переключатель роли Закупщик / Блогер на Главной и в Профиле.
- Каталог кампаний упрощен: поиск, быстрые фильтры, компактные карточки и раскрываемая форма создания.
- Карточка кампании переведена на мобильные вкладки: Основное, ТЗ, Блогеры, Чат, Календарь, Отзывы, Статистика.
- Профиль блогера переработан как быстрый decision screen: рейтинг, AI Score, ER, CPM, цена от, площадки и кнопка Пригласить.
- Чат визуально облегчен под mobile: компактный статус сделки сверху, Telegram-like сообщения и короткая форма ввода.
- Цветовая система стала спокойнее: белые поверхности, серый фон, коралловый основной акцент, синий только для AI, зеленый для success, желтый для warning.
- Bottom navigation стала ниже и проще, с пятью ключевыми разделами.

Что осталось на следующий этап:

- Дополнительно упростить Premium Deal Room до настоящих вкладок внутри сделки.
- Сделать AI экран еще более action-based, без длинных текстовых секций.
- Добавить реальные серверные данные и авторизацию вместо demo/localStorage.
- Подключить backend, real-time chat, file storage, платежи и AI endpoints.

## RC1.1 — Public Demo Prep

RC1.1 готовит vbloge к публичной демонстрации инвесторам, партнерам и первым пользователям.

Что добавлено:

- Public Demo Mode на первом экране `#/auth`: логотип, краткое описание, кнопки `Войти в демо` и `Выбрать сценарий`.
- 4 сценария одной кнопкой:
  - Demo №1: закупщик создает кампанию, приглашает блогера, получает сделку, отчет и отзыв;
  - Demo №2: AI подбирает блогера и объясняет рекомендацию;
  - Demo №3: AI Campaign Manager;
  - Demo №4: Premium Deal Room.
- Качественные связанные demo data: 40+ блогеров, 20 компаний, 30 кампаний, 50 сделок, 200+ сообщений, уведомления, отзывы и AI history.
- Dev Panel обновлен под public demo data, сценарии, reset, export/import Store.
- Public-ready metadata: favicon, manifest, theme color, description, Open Graph и Twitter card.
- Micro UX: CSS ripple для кнопок, плавные открытия, success animation, empty state illustration.

Структура проекта остается прежней:

- `assets/js/store.js` — localStorage Store.
- `assets/js/router.js` — hash Router.
- `assets/js/services/` — Service Layer поверх Store.
- `assets/js/views/` — экраны SPA.
- `assets/js/components/` — layout и UI helpers.
- `assets/css/styles.css` — theme/design system/mobile UX.

Roadmap:

- Milestone 4: backend API, авторизация, real-time chat, файлы и платежи.
- MVP: серверные permissions/state machine, webhooks, документы, production AI endpoints.

## Milestone 3 — Release Candidate 1

RC1 доводит прототип до состояния коммерческого mobile-first SaaS-продукта без смены архитектуры.

Добавлено:

- Design System поверх существующих компонентов: `Buttons`, `Inputs`, `Select`, `Textarea`, `Cards`, `Chips`, `Badges`, `Status Labels`, `Tabs`, `Modal`, `Bottom Sheet`, `Toast`, `Empty State`, `Skeleton`, `KPI Card`.
- Theme variables в `assets/css/styles.css`: цвета, радиусы, тени, spacing, motion, focus states, размеры карточек и заготовка dark mode через `:root[data-theme="dark"]`.
- Navigation polish: `aria-current`, breadcrumbs, сохранение scroll position, mobile safe-area для bottom navigation.
- Release Info route `#/about`: версия, build, changelog, roadmap, MVP state и готовность RC1.
- Dev Panel RC1: экспорт/импорт Store, reset, генератор демо-данных, role switch и запуск demo scenarios.
- Demo Data Generator: 50 блогеров, 30 кампаний, 100+ сообщений, сделки, уведомления и отзывы.
- Demo scenarios: полный путь сделки, блогер отправляет отчет, AI Campaign Manager, финальный отзыв.
- `demoService` в Service Layer. Сервис работает поверх текущего Store и использует существующие методы создания кампании, приглашения, сделки, сообщений и отзывов.
- Мобильная полировка: таблицы остаются карточками на мобильных, увеличены tap-targets, добавлены focus states и безопасный отступ для iPhone.

Актуальные RC1 routes:

- `#/home`
- `#/ai`
- `#/ai-manager`
- `#/ai-manager/:id`
- `#/campaigns`
- `#/campaigns/:id`
- `#/bloggers`
- `#/bloggers/:id`
- `#/deals`
- `#/deals/:id`
- `#/chat`
- `#/chat/:id`
- `#/notifications`
- `#/wallet`
- `#/company`
- `#/stats`
- `#/dev`
- `#/about`

Что остается до Milestone 4:

- подключить backend/API вместо localStorage;
- заменить demo-auth на реальную авторизацию;
- подключить real-time chat;
- подключить файловое хранилище для материалов и документов;
- подключить платежи/escrow provider;
- перенести permission/state machine проверки на сервер;
- подключить реальные AI endpoints.

Статическая модульная SPA без сборщика. Проект показывает демо-путь influencer marketing workspace: авторизация, выбор роли, кампании, приглашения, сделки, чат, AI-сценарии, аналитика и профиль.

## Структура

- `index.html` - точка входа.
- `assets/css/styles.css` - общий CSS, мобильная адаптация и состояния.
- `assets/js/app.js` - регистрация роутов, запуск приложения и глобальный поиск.
- `assets/js/router.js` - hash-based роутинг с поддержкой назад/вперед браузера.
- `assets/js/store.js` - единый localStorage-store `vbloge.store` с мягкой миграцией старого демо-хранилища.
- `assets/js/data.js` - связанные демо-данные.
- `assets/js/services/` - сервисный слой поверх store, готовый к подключению backend.
- `assets/js/components/` - общие UI-компоненты и layout.
- `assets/js/views/` - страницы приложения.
- `dev-server.ps1` - локальный static server.

## Роуты

- `#/auth` - авторизация и вход в демо
- `#/role` - выбор роли
- `#/home` - role-based dashboard
- `#/bloggers`, `#/bloggers/:id` - каталог и профиль блогера
- `#/campaigns`, `#/campaigns/:id` - каталог и карточка кампании
- `#/favorites` - избранное
- `#/invitations` - приглашения
- `#/deals`, `#/deals/:id` - сделки и timeline
- `#/chat`, `#/chat/:id` - чат по сделке
- `#/notifications` - центр уведомлений
- `#/ai` - AI-центр сценариев
- `#/profile` - профиль пользователя/блогера
- `#/stats` - аналитика
- `#/calendar` - календарь
- `#/wallet` - кошелек
- `#/settings` - настройки
- `#/dev` - Dev Panel

## Sprint 4

- Название проекта заменено на `vbloge` в интерфейсе, метаданных, store keys и README.
- Главный экран разделен по ролям: последние сделки, уведомления, быстрые действия и AI-рекомендации.
- Профиль блогера расширен: ER, CPM, средний охват, аудитория, категории, портфолио и календарь.
- AI переделан в центр сценариев: подбор блогеров, генерация ТЗ, идеи интеграций, анализ блогера, анализ кампании и расчет бюджета.
- Добавлен глобальный поиск по блогерам, кампаниям и сделкам.
- Добавлен раздел `Избранное`: закупщик сохраняет блогеров, блогер сохраняет кампании.
- Страница аналитики получила демо-графики и KPI.
- Добавлены состояния loading, empty, success, error и skeleton.
- Подготовлен сервисный слой: `authService`, `campaignService`, `dealService`, `chatService`, `aiService`, `analyticsService`, `notificationService`.

## Milestone 2 — vbloge OS Phase 1

- Главная страница переработана в role-based OS dashboard: приветствие, KPI, сделки, активность, быстрые действия, AI-рекомендации и ближайшие дедлайны.
- AI Home стал главным помощником: рекомендации ведут в блогеров, сделки, аналитику и календарь.
- Паспорт блогера расширен: AI Score, ER, CPM, охват, аудитория, категории, платформы, календарь, портфолио, последние интеграции и отзывы.
- Карточка сделки получила визуальный прогресс из 8 этапов: приглашение, принято, оплата, выполнение, проверка, публикация, завершение, отзыв.
- Центр уведомлений сгруппирован по активности: требуют внимания, сегодня, завершено, AI-рекомендации.
- Глобальный поиск получил фильтры, быстрые категории, последние поиски и популярные запросы.
- Wallet преобразован в финансовый центр: баланс, история, поступления, расходы, ожидающие выплаты и статистика.
- В Store подготовлены модели команды: компания, сотрудники, роли и права доступа. UI для команд пока не добавлялся.
- Добавлен `scoreService` для вычисляемого демо AI Score блогера.

## Milestone 2 — Phase 2: AI Campaign Manager

- Добавлен новый экран `#/ai-manager` и campaign route `#/ai-manager/:id`.
- AI стал менеджером кампаний: показывает активные РК, статус, что требует внимания, прогноз результата, риски, дедлайны и рекомендуемые действия.
- Для каждой кампании появился AI Plan: цель, блогеры, рекомендуемый бюджет, формат интеграции, дедлайны, риски и следующий лучший шаг.
- Рекомендации блогеров теперь строятся под конкретную кампанию: match score, AI Score, ER, CPM, прогноз охвата, причины выбора, риски и действия.
- Добавлены AI Actions: пригласить блогера, улучшить ТЗ, напомнить блогеру, проверить дедлайн, оптимизировать бюджет, открыть сделку и чат.
- Добавлен AI-риск-анализ на основе текущего Store: долгий ответ, низкий ER, близкий дедлайн, высокий бюджет, отсутствие отчета, зависание на проверке.
- Добавлен блок AI-дедлайнов и генератор AI-сообщений с сохранением в Store, вставкой в чат, копированием и переходом в чат.
- В карточке кампании появилась кнопка `Улучшить ТЗ с AI` и структура улучшенного ТЗ: задача, ключевой смысл, сценарий, CTA, ограничения, KPI, дедлайн, формат отчета.
- Главная страница получила блок `AI Campaign Manager` с рекомендациями, рисками, дедлайнами и переходом в менеджер.
- Store расширен структурами `aiPlans`, `aiRecommendations`, `aiRisks`, `aiGeneratedMessages`, `campaignForecasts`.
- Добавлены сервисы `aiCampaignService`, `recommendationService`, `riskService`, `deadlineService`; все работают поверх Store и готовы к замене источника данных на backend/API.

Доступные сценарии:

- Открыть `#/ai-manager` и выбрать активную кампанию.
- Посмотреть AI Plan и прогноз результата по РК.
- Подобрать блогера под конкретную кампанию и отправить приглашение.
- Сгенерировать сообщение для блогера, сохранить его в Store и вставить в связанный чат.
- Открыть кампанию и улучшить ТЗ через AI.
- Перейти из AI Actions в реальные разделы: блогеры, сделки, чат, календарь, аналитика.

Что осталось на следующий этап:

- Подключить реальные AI/API endpoints вместо демо-логики.
- Добавить серверную синхронизацию AI-планов, рисков и сообщений.
- Привязать AI Actions к ролям и правам команды.
- Расширить бизнес-логику сделок автоматическими AI-триггерами.

## Milestone 2 — Phase 3: Premium Deal Room

- Страница `#/deals/:id` переработана в полноценную рабочую комнату сделки.
- Deal Room включает статус, участников, кампанию, бюджет, escrow, premium timeline, ТЗ, материалы, дедлайны, чат, отчет, документы, историю действий, AI-подсказки и отзыв.
- Верхний блок сделки показывает кампанию, блогера, текущий этап, прогресс, бюджет, дедлайн и быстрые действия.
- Timeline расширен до 10 этапов: приглашение, принято, оплата, escrow, выполнение, отчет, проверка, публикация, завершено, отзыв.
- Добавлен escrow-блок: сумма сделки, статус оплаты, комиссия сервиса, заморожено в escrow, доступно к выплате, demo-действия оплаты, подтверждения, правок и выплаты блогеру.
- Добавлены материалы сделки: demo-файлы, ссылки, комментарии и добавление нового материала с сохранением в Store.
- Отчет блогера стал структурированным: ссылка, охват, просмотры, клики, ER, комментарий, статус проверки, подтверждение и запрос правок.
- Добавлены demo-документы: договор, счет, акт, чек, отчет.
- Добавлен activity log: кто сделал действие, что произошло, дата/время и связанный этап.
- Встроен AI Deal Assistant: важное сейчас, следующий шаг, риски, дедлайны, подсказки для сообщений и проверки отчета.
- Встроен preview чата сделки с быстрым сообщением, которое сохраняется в существующий чат.
- Deal Room связан с AI Campaign Manager через ссылку `AI Plan кампании`.
- Store расширен структурами `dealRooms`, `dealMaterials`, `dealReports`, `dealDocuments`, `dealActivity`, `escrowStates`, `dealAiSuggestions`.
- Добавлены сервисы `dealRoomService`, `escrowService`, `reportService`, `documentService`, `activityService`; `dealService` расширен методом `room(id)`.

Сценарии сделки:

- Открыть `#/deals/:id` и вести всю сделку из одной рабочей комнаты.
- Оплатить escrow, запросить правки, подтвердить выполнение и выплатить блогеру.
- Добавить материал, отправить структурированный отчет и подтвердить проверку.
- Отправить быстрое сообщение в связанный чат сделки.
- Использовать AI Deal Assistant для подсказок, проверки отчета и перехода на следующий этап.
- Открыть AI Plan кампании из Deal Room.

Что осталось на следующий этап:

- Реализовать реальные платежные состояния escrow через backend.
- Добавить загрузку файлов и документы из API.
- Сделать права доступа для действий закупщика, блогера и команды.
- Подключить AI-проверку отчета и ТЗ к реальной модели.

## Milestone 2 — Phase 4: Role Permissions + Real Product Logic

- Добавлен `permissionService`, который централизованно проверяет действия ролей: `canPay`, `canApprove`, `canUploadReport`, `canLeaveReview`, `canRequestChanges`, `canInvite`, `canWithdraw` и другие.
- Deal Room разделен по ролям:
  - закупщик видит управление сделкой, escrow, подтверждение отчета, запрос правок, завершение и отзыв;
  - блогер видит выполнение задания, отправку материалов, отчет, чат и запрос выплаты.
- Добавлена state machine сделки: `Draft` -> `Invitation Sent` -> `Accepted` -> `Escrow` -> `In Progress` -> `Report Submitted` -> `Revision Requested` -> `Approved` -> `Published` -> `Completed` -> `Reviewed`.
- Добавлен `dealStateMachineService`; переходы выполняются последовательно, без произвольных скачков.
- Все ключевые действия пишутся в Activity: оплата escrow, отправка отчета, запрос правок, отзыв, переход этапа.
- Dev Panel расширен проверками permissions и быстрым role switch.
- Добавлен `notificationEngine`: отчет блогера уведомляет закупщика, оплата escrow уведомляет блогера, правки и завершение создают системные уведомления.
- Добавлен `reviewService`: отзыв содержит оценку, комментарий и теги; отзывы влияют на рейтинг блогера/компании.
- Профиль блогера расширен: история сделок, последние отзывы, среднее время ответа, процент завершенных сделок, AI Score History.
- Добавлена полноценная страница компании `#/company`: логотип, описание, команда, финансы, кампании, отзывы и рейтинг.
- `analyticsService` теперь считает метрики поверх Store: среднее время сделки, средний бюджет, средний рейтинг, конверсия приглашений, успешные сделки и процент завершения.
- Store расширен структурами `reviews`, `companies`, `companyMembers`, `analyticsCache`, `notificationsQueue`.
- Добавлены premium badges, role chips и больше статусных состояний для role-aware интерфейса.

Новые сервисы:

- `permissionService`
- `dealStateMachineService`
- `reviewService`
- `companyService`
- `notificationEngine`
- расширен `analyticsService`

Новые сценарии:

- Переключить роль в Dev Panel и увидеть перестройку Deal Room.
- Проверить, что закупщик может управлять escrow и подтверждать отчет, а блогер может отправлять материалы/отчет.
- Завершить сделку и оставить отзыв с оценкой, комментарием и тегами.
- Открыть профиль блогера и увидеть историю сделок, отзывы и AI Score History.
- Открыть `#/company` и увидеть страницу компании закупщика.

Что остается до MVP:

- Реальный backend для ролей, прав и команд.
- Серверная state machine сделок и аудит действий.
- Реальная платежная интеграция escrow.
- Push/email уведомления вместо локальной очереди.
- Файловое хранилище материалов и документов.

## Локальный просмотр с телефона

Если телефон и компьютер в одной Wi-Fi сети:

```text
http://192.168.1.219:5174/#/home
```

Если вы не в одной локальной сети, нужен публичный tunnel или деплой. Проект готов к Vercel как статическое приложение:

- Framework Preset: `Other`
- Build Command: `npm run build`
- Output Directory: `.`
- Install Command: пусто или `npm install`

## Деплой на Vercel через GitHub

Проект подготовлен как статическая SPA без сборщика. В `package.json` есть no-op build script, а `vercel.json` фиксирует:

- `buildCommand`: `npm run build`
- `outputDirectory`: `.`
- `cleanUrls`: `true`
- `trailingSlash`: `false`

Публикация:

1. Создайте пустой репозиторий на GitHub, например `vbloge`.
2. В корне проекта выполните:

```powershell
git init
git add .
git commit -m "Prepare vbloge for Vercel deploy"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/vbloge.git
git push -u origin main
```

3. Откройте Vercel Dashboard и нажмите `Add New` -> `Project`.
4. Выберите репозиторий `vbloge` из GitHub.
5. В настройках проекта укажите:
   - Framework Preset: `Other`
   - Build Command: `npm run build`
   - Output Directory: `.`
   - Install Command: оставить пустым или `npm install`
6. Нажмите `Deploy`.

После этого каждый `git push` в ветку `main` будет запускать новый деплой на Vercel автоматически.

Быстрый tunnel:

```powershell
cloudflared tunnel --url http://127.0.0.1:5174
```

Команда выдаст временную ссылку вида `https://...trycloudflare.com`.

## Демо-сценарий

`#/auth` -> `Войти в демо` -> `#/role` -> `Закупщик` или `Блогер` -> `#/home`.

Полный бизнес-сценарий:

`Создать РК` -> `Пригласить блогера` -> `Принять приглашение` -> `Сделка` -> `Чат` -> `Следующий этап` -> `Отчет` -> `Завершено` -> `Отзыв`.

## Cloud MVP Redesign

Source baseline: GitHub main `a7f4005`. Work continues in the existing static ES-module SPA. Router, Store, service contracts, permissions and localStorage remain in place. No framework or runtime dependency was added. `DESIGN.md` records the approved visual direction; `assets/css/cloud-mvp.css` supplies the canonical presentation tokens over the compatible legacy stylesheet.

### Product and design system

Pearl canvas, white surfaces, coral primary actions, blue contextual AI, pastel quick actions, restrained shadows, consistent Cyrillic typography and 4/8/12/16/20/24/32 spacing. Floating safe-area navigation, dimensional CSS hero, reduced-motion support, accessible focus and action-sheet focus containment. Image-led campaign, creator, deal, chat and profile surfaces use existing local media with fixed frames and fallbacks. Portfolio cards open an inspectable detail dialog.

The campaign wizard keeps five steps, adds visual categories and selectable goals, validates each step and saves its draft in sessionStorage. Its selected campaign is carried into blogger recommendations and invitations. Blogger search and all four sorting controls are functional. Settings and availability persist locally. Deal material submission now starts work after payment; approval and completion no longer require entering a revision state. Primary actions expand the relevant disclosure before focusing its form.

### Routes and scenarios

Existing hash routes are retained: `/auth`, `/role`, `/home`, `/campaigns`, `/campaigns/:id`, `/bloggers`, `/bloggers/:id`, `/invitations`, `/deals`, `/deals/:id`, `/chat`, `/chat/:id`, `/profile`, `/company`, `/wallet`, `/notifications`, `/stats`, `/calendar`, `/settings`, `/favorites`, `/ai`, `/ai-manager`, `/ai-manager/:id`, `/about`, `/dev`.

Untouched installations receive a linked Investor seed: 20 creators, 9 companies, 12 campaigns, 22 deals and chats, invitations, reviews and notifications. Existing saved work is preserved. `/dev` offers **Восстановить Investor Demo** with a local backup and **Вернуть мои данные**. Six entry scenarios cover buyer, blogger, creation, invitation, payment and completion. Seed deadlines are relative to reset day. Logins no longer regenerate data.

### Assets

All media remain local under `assets/images`. Existing campaign photographs and portrait files are reused; no external image hotlinks, heavy 3D dependencies or new asset licenses were added. Seed identities and metrics are illustrative; the limited portrait library is reused across some generated profiles. Additional unique, licensed portraits remain desirable before external marketing.

### QA and commands

- `npm run dev`: portable Python static server on port 5174; the Windows PowerShell server remains available directly.
- `npm run build`: original static Vercel build contract remains unchanged.
- `node scripts/verify-workflows.mjs`: linked seed, buyer/blogger lifecycle, payment, creative, report, approval, payout, review, reset and exact backup restoration.
- Chromium route sweep at 390/430/768/1280/1440: 21 routes per viewport; no detected body overflow or broken loaded images. Campaign creation → preview → save → invitation → blogger acceptance, search, settings reload, chat send/reload, quick action sheet, back/forward checked.
- Rapid navigation revealed skipped View Transition promise rejections; the animation readiness promise is now handled.
- Six dead controls connected: blogger search, four sort buttons, settings save. Portfolio self-links now open details; deal CTAs now reveal collapsed forms.
- `git diff --check` passes.

### Hosting

Per the current request, deployment targets GPT Sites, not paid Vercel. `.openai/hosting.json` retains the Site identity. `node scripts/package-site.mjs` copies the same static app to ignored `dist/`; a deployment archive contains this directory and the hosting manifest. GitHub main remains untouched until PR review. Existing `vercel.json` stays compatible.

### Known limitations

This remains a browser-local investor MVP: authentication, payments, AI suggestions, uploaded file names and document actions are simulated; no money moves and no shared server state or production file storage is provided. Existing legacy CSS remains underneath the canonical layer. Some generated creators reuse portraits. Analytics and seeded historical portfolio metrics are illustrative. Production backend, provider integrations and real authorization are separate work.

## Quiet Workspace and AI preview

The November follow-up replaces the decorative premium treatment with a restrained document-and-workspace direction inspired by the clarity of Apple and Notion. The canonical stylesheet now uses warm neutrals, graphite main actions, modest coral identity accents, thin borders and quieter status colors. Contextual heroes show campaign media instead of decorative 3D objects. The original Router, Store, service layer and workflows are retained.

Media now has 34 locally generated WebP variants (128/256/512px portraits and 320/640px campaign imagery), `picture`/`srcset`, declared intrinsic dimensions and explicit cropping contracts. Avatar, portrait, campaign cover, portfolio, deal and chat crops are separate; JPEGs remain as fallbacks. No external image requests or additional licenses were introduced. Image variant files total about 456 KiB.

`#/ai` is now a role-aware drafting workspace:

- Buyers: complete brief/TZ, timed ad script, and practical answers about approvals, deadlines, reports and terms.
- Creators: integration plan, timed script, publication checklist and practical topic-specific advice.
- Inputs: campaign or original idea, product, objective, audience, platform, tone, key message, restrictions, CTA, duration and publication date.
- Editable sections, persistent role-separated drafts (latest 30), copy, UTF-8 `.txt` export, deletion with undo and explicit application of buyer briefs to an existing campaign. The previous campaign brief is retained as `aiBriefPrevious`; generation alone never overwrites it.
- Campaign detail, deal room, Home and Profile provide contextual entry points. Existing AI campaign planning remains at `#/ai-manager`.

This is an explicitly labeled **local AI preview**, using contextual drafting templates. It does not call a remote language model or claim live analysis. A real model can later replace `aiDraftService.generate` while retaining the editing and approval interface. Unspecified claims, promotional terms, numeric goals and dates remain questions/placeholders for the user, rather than invented facts.

Validation for this follow-up: `node scripts/verify-ai-drafts.mjs`, `node scripts/verify-workflows.mjs`, module syntax checks, browserless rendering of 28 route/role combinations, responsive source path/decode checks and duplicate-ID checks. All passed. The managed browser control tool was unavailable for this follow-up, so fresh browser viewport/screenshot QA is **not verified**; the earlier viewport results above apply to the earlier release.

## Marketplace release 3 — complete cooperation loop

The existing Sites project and private audience are retained. All hash routes and existing entity IDs stay valid. Additive `releaseService` migration supplies regional demo presentation fields without resetting saved campaigns, deals, drafts or reviews. Demo creator cards use existing optimized WebP portraits; the six source portraits are reused across 20 explicitly marked demonstration profiles.

The catalog is now portrait-led: two columns on 360/390, three on tablet and four on wide desktop. Search intersects city, niche, platform, format and maximum budget filters. Applied filters can be removed individually; empty results offer a reset. Query, filters and sort survive profile navigation and reload in the session, and Router scroll restoration returns to the previous list position. A shared portrait View Transition connects list and profile with a reduced-motion fallback. Muted plum selection text (#695466) on its tinted surface (#f0eaf0) has 5.79:1 contrast; catalog secondary labels have 4.85:1 against the warm canvas.

Offers preserve a snapshot of budget, deadline, format and brief. Store-level role/state checks and persisted semantic/request keys prevent duplicate offers and duplicate acceptance on retries. The deal follows the existing status model: accepted → demo payment → creative → result → revisions → resubmission → acceptance → demo completion → one review per role/deal. Results, financial actions, materials, chat participation and reviews have service-level participant checks. Existing duplicate historical review records are retained but deduplicated when displaying ratings. Short status confirmations explain that the next action changed. Deal and chat share a stable thread; submitted messages record the sender role.

The AI editor remains at `#/ai`, entered contextually from campaign or deal. It is explicitly labeled **Черновик по шаблону**. Edited drafts persist; copying and TXT export work. Applying a document opens a preview of old/new text with a confirmed choice to replace or append to campaign TZ. Existing TZ is retained as a backup. Instagram/Facebook cannot be ordered for the Russian scenario; discovery only offers permitted platform entries, and offers/acceptance reject excluded platforms. Platform guidance is a local RU policy rule, not live platform compliance monitoring.

### Release validation

- `npm test`: seed/workflow, role-aware AI documents, 28 route/role renders and source checks, plus dedicated revision/retry/permissions/rating/RU-policy tests.
- `npm run check`: syntax validation for all application JS modules. No ESLint or TypeScript configuration exists in this plain JS repository.
- `npm run build`: syntax check and real static packaging into `dist`; existing Vercel config remains unchanged.
- Chromium/Playwright user flow passed: catalog intersection and scroll return → wizard draft/reload → edited AI TZ/reload/copy/download/preview/append → offer/retry after reload → creator acceptance → demo payment → creative → persisted chat → result → revisions → corrected result → acceptance → demo completion → saved review/reload.
- 56 browser route/viewport checks at 360/390/768/1440: no detected document overflow, broken loaded images or JS page errors.
- Mobile/touch DPR3 at 360: long Cyrillic name and 1,250,000-ruble price, checked favorite/filter/navigation targets >=44px, reduced-motion and keyboard visualViewport proxy passed.
- Eight screenshots before and eight after compare catalog, creator profile, deal and AI editor at 390/1440. Before screenshots come from immutable published v2 commit `a42943b`; after screenshots use the release source. Eager loading is used only by screenshot capture to show all media.
- Real Safari/iPhone software keyboard and physical safe-area behavior have not been verified on hardware. The viewport proxy checks visibility logic; it is not a physical iPhone test.

All writes remain localStorage operations within one browser. Login/roles are demonstration identity; escrow/payment is explicitly simulated and transfers no money; image identities, metrics and historical portfolios are illustrative; AI uses local templates; material submission stores links, not binary uploads. There is no shared server database, real payment provider, live platform-policy feed or network mutation API. Retry guarantees cover local persisted operations, not a future server API or cross-device concurrency.
