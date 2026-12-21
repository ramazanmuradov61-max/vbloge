# Presentation architecture

The application remains a static, buildless ES-module SPA. Existing Router → view render/mount → Store/Services boundaries are unchanged. No data model identifiers or storage keys were changed by this rebuild.

| Owner | Responsibility |
| --- | --- |
| `design-system.css` | Palette, local Manrope, type/spacing/radius tokens, common surfaces, buttons, fields, chips, disclosure/modal/sheet behavior, image frames, AppShell/navigation, motion and reduced motion |
| `screens.css` | Composition for Home, campaign wizard/catalog/detail, creator catalog/profile, deals/Deal Room, chat, profiles, finance, analytics, AI and supporting screens |
| `product.js` | AppHeader, RoleSwitcher, QuickAction, CampaignCard, BloggerCard, DealCard, ProfileHeader, PremiumButton export |
| `premium.js` | Dimensional Hero, image/avatar/portfolio primitives, timeline, contextual AI, floating nav and media fallbacks |
| `ui.js` | Escaping, formatting, status semantics, generic buttons, modal/sheet, states and skeleton APIs |
| `layout.js` | Shell assembly, action-sheet ownership, scoped event lifetime, portfolio dialog, keyboard handling and contextual AI entry |

Old stylesheet files are removed, not imported behind a new override layer. Each component owns one base selector group plus explicit responsive adaptations. Screen layout never changes the semantic state machine. Shared card markup no longer lives separately inside list views.

Manrope is a variable WOFF with a preserved OFL license. Images are local WebP with JPEG fallback; all profile photography is illustrative. The signature artwork is CSS only, animated by transforms. No remote image or font request is required at runtime.

Only two behavior additions accompany presentation: campaign editing through campaignService.update (buyer + validation) and named chat material links through existing addMessage permissions. Neither changes accepted deal terms or requires a backend. Wallet history detail is read-only.
