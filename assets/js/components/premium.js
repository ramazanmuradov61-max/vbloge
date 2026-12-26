import { escapeHtml, initials, money, formatDate, progressBar, statusBadge } from "./ui.js";
import { isPhoto } from "./localPhoto.js";
import { icon } from "./icons.js";

const highResolution = new Set("street-sneaker training-session morning-run pouring-coffee cafe-window courtyard coffee-service cream-texture cosmetic-tube lesson-notes graduation work-at-home yoga-group sunrise-hills ridge lodge dessert salad sofa kitchen phone-in-hand fashion-outdoor lenses street-fashion bakery beauty-kit books boutique breakfast capsule city-walk coffee-duo coffee-flatlay desk dinner festival headphones hotel living mountain orange-runner perfume phone pizza produce red-runner road serum shopping skincare sport-gym sports-bottle studio-tech study watch workshop".split(" "));

const CAMPAIGN_MEDIA = {
  "nike-air-max": "nike-sneakers",
  "summer-launch": "app-launch",
  "back-to-school": "back-to-school",
  "smart-home": "tech-audio",
};

const BLOGGER_MEDIA = {
  "mila-fresh": "mila-fresh",
  "fit-vika": "fit-vika",
  "tech-den": "dmitry-lebedev",
  "city-food": "city-food",
};

const CAMPAIGN_LIBRARY = [
  "nike-sneakers",
  "luma-beauty",
  "coffee-map",
  "back-to-school",
  "app-launch",
  "city-food",
  "tech-audio",
  "summer-fragrance",
];

const PROFILE_LIBRARY = [
  "mila-fresh",
  "fit-vika",
  "dmitry-lebedev",
  "anna-morozova",
  "city-food",
  "ekaterina-volkova",
];

const stableIndex = (value, length) => {
  const hash = [...String(value || "vbloge")].reduce((sum, char) => ((sum * 31) + char.charCodeAt(0)) >>> 0, 7);
  return hash % length;
};

export const campaignMediaKey = (campaign = {}) => {
  if (/^[a-z0-9-]+$/.test(campaign.mediaKey || "")) return campaign.mediaKey;
  if (CAMPAIGN_MEDIA[campaign.id]) return CAMPAIGN_MEDIA[campaign.id];
  if (/фестивал|концерт|событи/i.test(`${campaign.title} ${campaign.category}`)) return "festival";
  if (/дом|интерьер/i.test(campaign.category)) return "living";
  if (/красот/i.test(campaign.category)) return "luma-beauty";
  if (/путешеств|travel|море/i.test(`${campaign.title} ${campaign.category}`)) return "travel-coast";
  if (/авто|auto/i.test(`${campaign.title} ${campaign.category}`)) return "automotive";
  if (/мода|одежд|fashion/i.test(`${campaign.title} ${campaign.category}`)) return "fashion-edit";
  if (/образован|учеб|школ/i.test(`${campaign.title} ${campaign.category}`)) return "education-lab";
  const source = `${campaign.title || ""} ${campaign.category || ""}`.toLowerCase();
  if (/космет|beauty|уход|парфюм/.test(source)) return "luma-beauty";
  if (/море|путешеств|travel/.test(source)) return "summer-fragrance";
  if (/кофе|coffee/.test(source)) return "coffee-map";
  if (/еда|food|ресторан|достав/.test(source)) return "city-food";
  if (/образован|school|учеб|campus/.test(source)) return "back-to-school";
  if (/тех|gadget|дом|audio|науш/.test(source)) return "tech-audio";
  if (/прилож|app|mobile/.test(source)) return "app-launch";
  if (/спорт|nike|обув|кроссов/.test(source)) return "nike-sneakers";
  return CAMPAIGN_LIBRARY[stableIndex(campaign.id || campaign.title, CAMPAIGN_LIBRARY.length)];
};

export const campaignImage = (campaign = {}) => `./assets/images/campaigns/${campaignMediaKey(campaign)}.jpg`;

export const profileMediaKey = (person = {}) => {
  if (/^[a-z0-9-]+$/.test(person?.mediaKey || "")) return person.mediaKey;
  const id = typeof person === "string" ? person : person.id;
  const name = typeof person === "string" ? person : person.name;
  if (BLOGGER_MEDIA[id]) return BLOGGER_MEDIA[id];
  if (/анна|anna/i.test(name || id || "")) return "anna-morozova";
  if (/екатер|ekater/i.test(name || id || "")) return "ekaterina-volkova";
  return PROFILE_LIBRARY[stableIndex(id || name, PROFILE_LIBRARY.length)];
};

export const profileImage = (person = {}) => `./assets/images/profiles/${profileMediaKey(person)}.jpg`;

const mediaFrame = ({ src, alt, className = "", loading = "lazy", fallback = "VB" }) => {
  if (isPhoto(src)) return `<span class="media-frame ${escapeHtml(className)}"><span class="media-fallback" aria-hidden="true">${escapeHtml(fallback)}</span><img src="${src}" width="640" height="640" alt="${escapeHtml(alt)}" loading="${loading}" decoding="async" data-premium-media /></span>`;
  const profile = src.includes("/profiles/");
  const base = src.replace(/\.jpg$/, "");
  const large = highResolution.has(base.split("/").pop()) ? `, ${escapeHtml(base)}-960.webp 960w` : "";
  const sizes = className.includes("full-portrait") ? "(max-width:767px) calc(100vw - 40px), 512px" : profile ? (/avatar-(xs|sm|md)/.test(className) ? "56px" : "(max-width: 767px) calc((100vw - 52px) / 2), 300px") : /detail-media|portfolio-media|premium-campaign-media|market-cover|studio-print|case-cover/.test(className) ? "(max-width: 767px) calc(100vw - 40px), 640px" : "(max-width: 767px) 104px, 160px";
  return `
  <span class="media-frame ${escapeHtml(className)}">
    <span class="media-fallback" aria-hidden="true">${escapeHtml(fallback)}</span>
    <picture><source type="image/webp" srcset="${escapeHtml(base)}-${profile ? "128.webp 128w, " + escapeHtml(base) + "-256.webp 256w, " + escapeHtml(base) + "-512.webp 512w" : "320.webp 320w, " + escapeHtml(base) + "-640.webp 640w" + large}" sizes="${sizes}" /><img src="${escapeHtml(src)}" width="${profile ? 512 : 640}" height="${profile ? 512 : 640}" sizes="${sizes}" alt="${escapeHtml(alt)}" loading="${loading}" decoding="async" fetchpriority="${loading === "eager" ? "high" : "auto"}" draggable="false" data-premium-media /></picture>
  </span>
`;
};

export const campaignThumbnail = ({ campaign, className = "", loading = "lazy" }) =>
  mediaFrame({
    src: isPhoto(campaign?.coverPhoto) ? campaign.coverPhoto : campaignImage(campaign),
    alt: campaign?.title ? `Обложка кампании ${campaign.title}` : "Обложка кампании",
    className: `campaign-thumbnail ${className}`,
    loading,
    fallback: initials(campaign?.brand || campaign?.title || "VB"),
  });

export const profileAvatar = ({ person, name, className = "", size = "md", verified = false, online = false, loading = "lazy" }) => {
  const displayName = name || person?.displayName || person?.name || "Пользователь";
  return `
    <span class="profile-avatar avatar-${escapeHtml(size)} ${escapeHtml(className)}">
      ${mediaFrame({
        src: isPhoto(person?.portrait) ? person.portrait : profileImage(person || displayName),
        alt: displayName,
        className: `profile-avatar-media media-avatar-${size} ${className==="full-portrait"?"full-portrait":""}`,
        loading,
        fallback: initials(displayName),
      })}
      ${verified ? `<span class="verified-mark" aria-label="Профиль подтвержден">${icon("check", { size: 10 })}</span>` : ""}
      ${online ? `<span class="online-mark" aria-label="В сети"></span>` : ""}
    </span>
  `;
};

export const metricWidget = ({ label, value, iconName = "", tone = "neutral" }) => `
  <div class="metric-widget tone-${escapeHtml(tone)}">
    ${iconName ? `<span aria-hidden="true">${icon(iconName, { size: 16 })}</span>` : ""}
    <small>${escapeHtml(label)}</small>
    <strong>${escapeHtml(value)}</strong>
  </div>
`;

export const statusChip = (status) => statusBadge(status);

export const premiumHero = ({ kicker, title, text, actionLabel, actionHref, visual = "wallet", campaign = null, artwork = "" }) => `
  <section class="premium-hero hero-${escapeHtml(visual)}">
    <div class="premium-hero-copy">
      <span class="premium-hero-kicker">${escapeHtml(kicker)}</span>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ""}
      ${actionHref ? `<a class="btn premium-hero-action" href="${escapeHtml(actionHref)}"><span>${escapeHtml(actionLabel || "Открыть")}</span>${icon("arrow", { size: 18 })}</a>` : ""}
    </div>
    <div class="premium-hero-visual" aria-hidden="true">
      ${artwork || (campaign
        ? campaignThumbnail({ campaign, className: "hero-campaign-media", loading: "eager" })
        : `<span class="hero-object object-${escapeHtml(visual)}"><i></i><i></i><b>${visual === "wallet" ? "₽" : visual === "creative" ? "✦" : "✓"}</b></span>`)}
    </div>
  </section>
`;

export const portfolioCard = ({ title, meta, imageKey, campaign, image, href = "#" }) => `
  <a class="portfolio-card" href="${escapeHtml(href)}">
    ${isPhoto(image) ? `<span class="media-frame portfolio-media"><img loading="lazy" src="${image}" alt="${escapeHtml(title)}"></span>` : mediaFrame({
      src: campaign ? campaignImage(campaign) : `./assets/images/campaigns/${escapeHtml(imageKey || "summer-fragrance")}.jpg`,
      alt: title,
      className: "portfolio-media",
      fallback: initials(title),
    })}
    <span class="portfolio-overlay"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(meta || "Интеграция")}</small></span>
  </a>
`;

export const dealStatusWidget = ({ deal, campaign, blogger, unread = 0 }) => `
  <a class="deal-status-widget" href="#/deals/${escapeHtml(deal.id)}">
    ${campaignThumbnail({ campaign, className: "deal-status-media" })}
    <span class="deal-status-copy">
      <span class="deal-status-top">${statusChip(deal.status)}${unread ? `<b class="unread-badge">${Math.min(unread, 9)}</b>` : ""}</span>
      <strong>${escapeHtml(campaign?.title || deal.number)}</strong>
      <small>${escapeHtml(blogger?.displayName || blogger?.name || "Блогер")} · ${money(deal.amount)}</small>
    </span>
    <span class="deal-status-tail"><small>${escapeHtml(formatDate(deal.due))}</small>${icon("chevron", { size: 18 })}</span>
  </a>
`;

export const animatedTimeline = (items = []) => `
  <section class="animated-timeline" aria-label="Прогресс сделки">
    <div class="timeline-track" aria-hidden="true"><span style="--timeline-progress:${Math.max(0, Math.min(100, ((items.filter((item) => item.state === "completed").length + 0.5) / Math.max(items.length, 1)) * 100))}%"></span></div>
    ${items.map((item, index) => `
      <div class="timeline-step ${escapeHtml(item.state || "upcoming")}">
        <span>${item.state === "completed" ? icon("check", { size: 12 }) : index + 1}</span>
        <strong>${escapeHtml(item.title)}</strong>
      </div>
    `).join("")}
  </section>
`;

export const aiSuggestionCard = ({ title, text = "", href = "", action = "Открыть" }) => `
  <article class="ai-suggestion-card">
    <span class="ai-suggestion-icon" aria-hidden="true">${icon("ai", { size: 18 })}</span>
    <div><small>AI-подсказка</small><strong>${escapeHtml(title)}</strong>${text ? `<p>${escapeHtml(text)}</p>` : ""}</div>
    ${href ? `<a class="icon-button" href="${escapeHtml(href)}" aria-label="${escapeHtml(action)}">${icon("arrow", { size: 18 })}</a>` : ""}
  </article>
`;

export const floatingPrimaryAction = ({ label = "Быстрые действия" } = {}) => `
  <button class="floating-primary-action" type="button" data-quick-create aria-label="${escapeHtml(label)}" aria-expanded="false">
    ${icon("plus", { size: 25 })}
  </button>
`;

export const animatedBottomNav = ({ items = [], currentPath = "/home" }) => {
  const activeFor = (item) => currentPath === item.path || (item.path !== "/home" && currentPath.startsWith(`${item.path}/`));
  const activeIndex = items.findIndex(activeFor);
  const slots = [0, 1, 3, 4];
  const activeSlot = activeIndex >= 0 ? slots[activeIndex] : 2;
  const tab = (item) => `
    <a class="mobile-tab ${activeFor(item) ? "active" : ""}" href="#${escapeHtml(item.path)}" ${activeFor(item) ? 'aria-current="page"' : ""}>
      <span class="nav-icon" aria-hidden="true">${icon(item.icon, { size: 21 })}</span>
      <span>${escapeHtml(item.label)}</span>
    </a>
  `;

  return `
    <nav class="mobile-tabbar ${activeIndex < 0 ? "no-active" : ""}" aria-label="Мобильная навигация" style="--active-slot:${activeSlot}">
      <span class="mobile-tab-indicator" aria-hidden="true"></span>
      ${tab(items[0])}
      ${tab(items[1])}
      ${floatingPrimaryAction()}
      ${tab(items[2])}
      ${tab(items[3])}
    </nav>
  `;
};

export const bindMediaFallbacks = (root = document) => {
  root.querySelectorAll("img[data-premium-media]").forEach((image) => {
    const fail = () => image.closest(".media-frame")?.classList.add("media-error");
    image.addEventListener("error", fail, { once: true });
    if (image.complete && image.naturalWidth === 0) fail();
  });
};
