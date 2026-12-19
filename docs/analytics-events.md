# X-Talent Frontend 數據埋點規範與事件總表 (`docs/analytics-events.md`)

本文件為 `X-Talent-Frontend` 前端行為追蹤（Google Analytics 4 與 Microsoft Clarity）之單一規格參考，涵蓋架構設計、基礎事件（`page_view`、`scroll_depth`、`button_click`）、宣告式低侵入按鈕與業務漏斗埋點介面、全站業務事件對照表，以及個資（Zero-PII）安全紅線。

---

## 1. 架構與載入機制

1. **消除初次進站競態與 Inline Script 風險（`AnalyticsBootstrap` Client 模組 + `afterInteractive` 外部腳本）**
   - `src/app/layout.tsx` 透過 `isValidGaMeasurementId` 與 `isValidClarityProjectId` 驗證 `NEXT_PUBLIC_GA_ID`（僅接受 `/^G-[A-Z0-9]+$/i`）與 `NEXT_PUBLIC_CLARITY_ID`，並由專屬 Client 元件 `src/components/AnalyticsBootstrap.tsx` 於 `useInsertionEffect` 階段呼叫 `initGa4(gaId)` 與 `initClarity(clarityId)` 初始化型別安全的 `window.dataLayer`、`window.gtag` 與 `window.clarity.q` 佇列（零 `dangerouslySetInnerHTML` 與零字串拼接，徹底杜絕 XSS / CodeQL 注入風險），同時執行 `gtag('config', gaId, { send_page_view: false, page_location, page_title })` 關閉 GA4 預設自動頁面瀏覽。
   - 外部 `https://www.googletagmanager.com/gtag/js` 與 `https://www.clarity.ms/tag/<id>` 透過 Next.js `<Script strategy="afterInteractive" />` 非阻塞載入；Clarity 腳本 `onLoad` 時執行 `registerClarityMetadataListener()` 擷取去識別化播放網址（`https://clarity.microsoft.com/player/${projectId}/${userId}/${sessionId}`），並在發送關鍵流失／異常事件時以 `clarity_playback_url` 直通 BigQuery `event_params`（不註冊為 GA4 UI 自訂維度以避免高基數，且不回寫至 `clarity('set')`）。
2. **全域追蹤元件（`src/components/PageViewTracker.tsx` 單一薄層 React／DOM 轉接器 + `src/lib/telemetrySessionCoordinator.ts` 無框架協調器，`#979`）**
   - **初次進站與 SPA 換頁 `page_view`（`TelemetrySessionCoordinator`）**：`PageViewTracker` 僅將 `usePathname()` 與 NextAuth `useSession()` 餵入零 React／Next／DOM 全域依賴之 `createTelemetrySessionCoordinator`（注入 Analytics、Sentry Sink 與 Document 讀取 Port）；客戶端初次掛載期間若 `status === 'loading'` 會暫緩送出首筆 `page_view`（具備 1.5 秒逾時保護 `INITIAL_SESSION_RESOLVE_TIMEOUT_MS`，避免 `/api/auth/session` 異常阻塞埋點），協調器在同一次狀態轉移內先寫入 `user_id`／`user_role` 再釋放延遲的 `page_view`，與 JSX 掛載或 Effect 執行順序無關，確保已登入會員重整或進站首筆 `page_view` 即正確附帶 `user_id` 與 `user_role`。同時對 React Strict Mode 同路徑重複執行去重，並於停留 `/profile/[id]` 期間透過 `MutationObserver` 追蹤非同步串流更新之 `<title>`，離開個人頁時自動攔截殘留的真實姓名標題（遮罩狀態機內聚於協調器，`PageViewTracker` 只負責轉送 `MutationObserver` 事件）。任一 Sink 拋錯皆被隔離並經 `onSinkFailure`（僅記錄 Sink 名稱與操作名，零 Payload）回報，不阻斷其他 Sink 與 `page_view`。
   - **單一事件分段滾動深度 `scroll_depth`（`useScrollDepthTracking`）**：採用 `window.requestAnimationFrame` 節流與 `{ passive: true }` 監聽器，統一以單一事件名稱 `scroll_depth` 搭配數值參數 `percent_scrolled`（`25`、`50`、`75`、`100`）依序發送該次滾動新跨越的所有門檻；達 `100%` 全數門檻後自動解除當前頁面的 `scroll` 監聽器以節省長列表效能，並於 SPA 換頁時重置門檻。
   - **宣告式低侵入點擊委派 `[data-analytics-click]`（`useAnalyticsClickDelegation`）**：透過單一全域 `document` Capture-phase 被動點擊委派監聽器，自動擷取含 `data-analytics-click`（以及選填 `data-analytics-event`、`data-analytics-location`、`data-analytics-feature`、`data-analytics-omit-destination`、`data-analytics-param-*`）的元素，連 Radix `DropdownMenu` / `Sheet` / `Popover` 關閉卸載前也能穩定攔截。
3. **NextAuth 會員身分與角色同步（`src/lib/telemetrySessionCoordinator.ts` + `PageViewTracker.tsx` + `Providers.tsx`）**
   - `Providers.tsx` 於 `<SessionProvider>` 內僅掛載單一 `<PageViewTracker />`，由協調器以同一份身分同時寫入 GA4／Clarity（`setAnalyticsUserContext`）與 Sentry（`Sentry.setUser` + `user_role` Tag）；`AnalyticsUserSync` 與 `SentryUserSync` 已於 `#979` 移除。
   - **登入狀態（`mentee` / `mentor`）**：僅讀取內部 `session.user.id` 與布林值 `session.user.isMentor`，透過 `sanitizeAnalyticsUserId` 驗證（Sentry 端 `sanitizeSentryUserId` 共用同一嚴格不透明 ID 規則，拒絕 `'null'`、`'undefined'`、`'0'`、`'guest'`、Email 與 JWT）後執行 `gtag('config', gaId, { send_page_view: false, user_id, user_role })`，並同步呼叫 `clarity('identify', userId)`（嚴禁傳入第 4 參數 `friendlyName` 明文名稱），自動將 `user_id` 與 `user_role`（`'mentee'` \| `'mentor'`）附帶於後續所有 GA4 事件，支援跨裝置與跨工作階段漏斗歸因。
   - **訪客與登出清除（`guest`）**：未登入訪客設定 `user_role: 'guest'`（不附帶 `user_id`）；會員執行登出（`useHeaderNavigation`、`SessionErrorWatcher`、帳號刪除登出）或 Session 失效轉為 `unauthenticated` 時，立即發送 `gtag('config', gaId, { send_page_view: false, user_id: null, user_role: 'guest' })` 將 GA4 `user_id` 設為 `null` 清除，防止共用裝置後續瀏覽誤歸因至前一位會員。
4. **雙重分析後端同步與全域欄位防護（`src/lib/analytics.ts`）**
   - `dispatchGa4Event` 於每次送出事件時自動帶入經清洗之 `page_location`、`page_title`，以及當前工作階段之 `user_id`（僅已登入會員）與 `user_role`（`'mentee'` \| `'mentor'` \| `'guest'`），防止 `gtag.js` 背景回退讀取含敏感 Token、`?q=` 關鍵字或真實姓名之原始 DOM 狀態。
   - `trackEvent` 清洗參數後同步送往 GA4 與 Microsoft Clarity（透過 `setAnalyticsTag` 安全寫入已去識別化的 Session Replay 篩選標籤；高頻事件如 `scroll_depth` 與 Web Vitals 則透過 `{ skipClarity: true }` 略過 Clarity）。
5. **前後端數據職責邊界（Backend 算結果帳 vs. Frontend 抓未進 DB 卡關與歸因，`#950`）**
   - **已寫入資料庫之業務結果與後端 API 異常一律以資料庫與後端監控為單一真相（Single Source of Truth）**：預約審核結果（接受、拒絕、學員／導師取消、24 小時未回覆系統自動取消、導師回覆速度）、課後評價分數與未出席原因、全站真實註冊／導師建檔人數與即時排程庫存，統一由後端統計 API（`#923`）與業務資料表（`reservation_intents`、`meeting_attendance_reports`、`profiles`）計算，避免因瀏覽器 AdBlocker（約 20%–30% 阻擋率）或背景排程造成前後端報表數字兜不攏。
   - **前端埋點專注於後端資料庫看不見之行為與管道歸因**：
     1. **未進資料庫前之卡關與跳離流失**：客戶端表單驗證擋下（`form_validation_failed`）、跳轉外部 Google OAuth 前之點擊（`auth_oauth_started`）、登入評價自動彈窗曝光與按叉叉略過（`feedback_prompt_shown` / `feedback_prompt_dismissed`）、導師當月無時段（`mentor_no_available_slots`）與未登入攔截（`auth_gate_triggered`）。
     2. **最薄流量來源歸因終點**：保留 `sign_up`、`login`、`reservation_booking_confirmed`、`mentor_bookmark_toggle` 僅供計算各行銷管道（UTM / 社群來源）轉換率與跨頁漏斗銜接，**嚴禁作為全站總業績或總人數統計依據**。
     3. **API 異常零 GA4 噪音**：如 Google Meet 連結取得失敗（`meet_link_fetch_failed`）、排程儲存失敗（`schedule_save_failed`）、背景頭像上傳失敗（`avatar_upload_failed`）由 Sentry 與後端 Log 統計，前端僅呼叫 `upgradeClaritySession(reason)` 保留當下螢幕錄影供工程除錯，不額外發送 GA4 錯誤事件。

---

## 2. 低侵入式埋點接入方式

### 方式 A：宣告式 HTML Data Attributes（優先推薦，零函式引入、支援 Server & Client Component）

一般導覽按鈕（預設送出 `button_click`）：

```tsx
<Link
  href="/mentor-pool"
  data-analytics-click="header_nav_mentor_pool"
  data-analytics-location="header"
  data-analytics-feature="navigation"
>
  尋找導師
</Link>
```

帶結構化業務參數之漏斗互動（使用 `data-analytics-event` 與 `data-analytics-param-*`）：

```tsx
<Link
  href={`/profile/${id}`}
  data-analytics-click="mentor_card"
  data-analytics-event="mentor_card_click"
  data-analytics-feature="mentor_pool"
  data-analytics-location="mentor_pool_list"
  data-analytics-param-mentor-id={String(id)}
>
  ...
</Link>
```

- 元素本身或其內外層互動容器處於 `disabled` / `aria-disabled="true"` 時自動忽略，不送出事件。
- 若外連網址可能包含個人帳號識別碼（例如個人頁 LinkedIn / GitHub URL），加上 `data-analytics-omit-destination="true"` 即可省略 `link_url`，僅保留安全的 `platform` 與數值 `mentor_id`。

### 方式 B：程式化 Helper（適用於表單送出成功、API 回呼或複雜業務狀態）

```ts
import { trackButtonClick, trackEvent } from '@/lib/analytics';

trackButtonClick({
  buttonId: 'hero_explore_mentors',
  location: 'landing_hero',
  destination: '/mentor-pool',
  feature: 'navigation',
});

trackEvent({
  name: 'reservation_booking_confirmed',
  feature: 'reservation',
  metadata: { role: 'mentee' },
});
```

---

## 3. 個資安全（Zero-PII）強制防線

`src/lib/analytics.ts` 於資料離開應用層前強制執行以下清洗規則：

1. **禁止傳遞之個資欄位（Key 攔截）**：自動剔除 `email`、`user_email`、`name`、`user_name`、`full_name`、`display_name`、`password`、`*token*`、`secret`、`code`、`state`、`phone`、`mobile`、`tel` 以及自由輸入搜尋字詞 `q`、`query`、`search`、`search_pattern`、`keyword` 等敏感鍵名。
2. **敏感數值特徵攔截（Value 攔截）**：任何字串值（含多重 URL 解碼後）若符合 Email 格式、JWT（`eyJ...`）、`Bearer <token>` 或非允許協定（`javascript:`、`data:`、`vbscript:`、`mailto:`、`tel:`、`sms:`），該欄位即被自動丟棄。
3. **嚴格 URL 協定白名單、路徑個資遮罩與巢狀 Redirect 遞迴清洗（`sanitizeUrlForAnalytics`）**：
   - 嚴格白名單僅允許單一 `/` 開頭之站內相對路徑（拒絕雙斜線 `//` 與含反斜線之路徑）以及 `http:` / `https:` 網址；全面阻擋 `javascript:`、`data:`、`vbscript:`、`mailto:`、`tel:` 等非 HTTP 協定。
   - 路徑區段解碼後若含 Email 或憑證特徵，強制退回安全根路徑 `/`。
   - 自動移除 Hash Fragment（`#...`）、敏感 Query 參數與自由搜尋字串 `?q=`，並對 `callbackUrl` 等巢狀跳轉網址（含雙重編碼）進行最多 3 層遞迴清洗，超過層數上限採 Fail-closed 丟棄（例如 `/auth/signin?callbackUrl=%2Fauth%2Femail-verify%3Ftoken%3Dxxx%26source%3Dbanner` 自動淨化內部 `token` 並保留 `source=banner`）。
4. **動態個人頁標題去識別化（`resolveSafePageTitle` + SPA 殘留標題防護）**：
   - `/profile/[userId]` 統一覆寫 `page_title` 為 `'User Profile'`；`/profile/[userId]/edit` 統一覆寫為 `'Profile Edit'`（靜態路由 `/profile/card` 保留原標題）。
   - 當使用者從 `/profile/[userId]` 透過 SPA 切換至其他頁面且 `document.title` 尚未刷新時，`PageViewTracker`（含非同步 `<title>` `MutationObserver`）與 `resolveSafePageTitle` 雙重攔截殘留姓名標題，確保真實姓名絕不外洩至 GA4。
5. **內部 User-ID 嚴格格式白名單（`sanitizeAnalyticsUserId`）**：
   - `user_id` 僅接受平台內部純識別碼（`/^[A-Za-z0-9_-]{1,64}$/`，生產環境為純數值字串如 `'7482008160728084'`），嚴禁傳遞 Email、真實姓名（含空白或非 ASCII 字元）、JWT（`eyJ...`）或任何 `accessToken` / `refreshToken`；不符合白名單之值一律轉為 `null` 丟棄。

---

## 4. 基礎與全站導覽埋點事件總表

### 4.1 基礎瀏覽與互動事件

| 事件名稱 (`event`) | `feature`                                                                      | 觸發時機與位置                                                                        | 關鍵參數 (`params`)                                             | 個資防護說明                                            |
| :----------------- | :----------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ | :-------------------------------------------------------------- | :------------------------------------------------------ |
| `page_view`        | — (GA4 標準)                                                                   | 初次進站掛載、SPA 路由切換（`PageViewTracker`）                                       | `page_path`, `page_location`, `page_title`                      | URL 遞迴清洗憑證與 `?q=`；個人頁與 SPA 殘留標題去識別化 |
| `scroll_depth`     | `engagement`                                                                   | 頁面垂直滾動跨越 25% / 50% / 75% / 100%（單一事件、依序補齊新門檻、達 100% 自動解綁） | `percent_scrolled` (`25` \| `50` \| `75` \| `100`), `page_path` | 僅含數值百分比與清洗後路徑；`skipClarity: true`         |
| `button_click`     | `navigation` / `auth` / `onboarding` / `profile` / `favorites` / `reservation` | 點擊含 `data-analytics-click`（未覆寫 `data-analytics-event`）之導覽或 CTA            | `button_id`, `button_location`, `link_url` (選填), `page_path`  | `link_url` 僅允許 HTTP(S) 與站內路徑並自動遞迴清洗      |

### 4.2 全站 Header / 行動版漢堡選單 / 會員選單 (`button_id` 對照)

| `button_id`                                                              | 觸發元件與位置 (`button_location`)         | `feature`     | 對應動作                                        |
| :----------------------------------------------------------------------- | :----------------------------------------- | :------------ | :---------------------------------------------- |
| `header_logo`                                                            | `Header.tsx` (`header`)                    | `navigation`  | 點擊左上角品牌 Logo 回到首頁                    |
| `header_nav_mentor_pool`                                                 | `Header.tsx` (`header`)                    | `navigation`  | 桌機導覽列點擊「尋找導師」                      |
| `header_nav_become_mentor`                                               | `Header.tsx` (`header`)                    | `onboarding`  | 桌機導覽列（訪客／學員）點擊「成為導師」        |
| `header_nav_my_mentor_page`                                              | `Header.tsx` (`header`)                    | `navigation`  | 桌機導覽列（導師）點擊「我的導師頁面」          |
| `header_nav_about`                                                       | `Header.tsx` (`header`)                    | `navigation`  | 桌機導覽列點擊「關於 X-Talent」                 |
| `header_signup` / `header_signin`                                        | `GuestActionButtons.tsx` (`header`)        | `auth`        | 桌機訪客點擊「註冊」／「登入」                  |
| `mobile_menu_open`                                                       | `HamburgerMenu.tsx` (`mobile_menu`)        | `navigation`  | 行動版訪客開啟漢堡導覽選單                      |
| `mobile_nav_mentor_pool`                                                 | `HamburgerMenu.tsx` / `MobileUserMenu.tsx` | `navigation`  | 行動版選單點擊「尋找導師」                      |
| `mobile_nav_become_mentor`                                               | `HamburgerMenu.tsx` (`mobile_menu`)        | `onboarding`  | 行動版訪客選單點擊「成為導師」                  |
| `mobile_nav_about`                                                       | `HamburgerMenu.tsx` / `MobileUserMenu.tsx` | `navigation`  | 行動版選單點擊「關於 X-Talent」                 |
| `mobile_signin` / `mobile_signup`                                        | `HamburgerMenu.tsx` (`mobile_menu`)        | `auth`        | 行動版訪客點擊「登入」／「註冊」                |
| `user_menu_profile` / `mobile_user_menu_profile`                         | `UserDropdown.tsx` / `MobileUserMenu.tsx`  | `navigation`  | 已登入會員點擊進入個人頁面（不傳姓名與 userId） |
| `user_menu_share_profile` / `mobile_user_menu_share_profile`             | `UserDropdown.tsx` / `MobileUserMenu.tsx`  | `profile`     | 已登入會員點擊「分享個人頁面」                  |
| `user_menu_mentor_reservations` / `mobile_user_menu_mentor_reservations` | `UserDropdown.tsx` / `MobileUserMenu.tsx`  | `reservation` | 導師點擊「導師預約管理」                        |
| `user_menu_become_mentor` / `mobile_user_menu_become_mentor`             | `UserDropdown.tsx` / `MobileUserMenu.tsx`  | `onboarding`  | 學員點擊「成為導師」                            |
| `user_menu_my_reservations` / `mobile_user_menu_my_reservations`         | `UserDropdown.tsx` / `MobileUserMenu.tsx`  | `reservation` | 已登入會員點擊「我的預約」                      |
| `user_menu_my_favorites` / `mobile_user_menu_my_favorites`               | `UserDropdown.tsx` / `MobileUserMenu.tsx`  | `navigation`  | 已登入會員點擊「我的收藏」進入 `/favorites`     |
| `user_menu_logout` / `mobile_user_menu_logout`                           | `UserDropdown.tsx` / `MobileUserMenu.tsx`  | `auth`        | 已登入會員點擊「登出」                          |

---

## 5. 核心業務漏斗事件總表

### 5.1 首頁、探索導師池與我的收藏 (`mentor_pool` / `favorites`)

| 事件名稱 (`event`)                                                                     | `feature`                               | 觸發位置                                                                                         | 關鍵參數                                                                                                                                                  | 說明                                                                                                                                                                                       |
| :------------------------------------------------------------------------------------- | :-------------------------------------- | :----------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `homepage_cta_click`                                                                   | —                                       | `HomePageCtaButton.tsx`                                                                          | `cta`, `variant`, `label`                                                                                                                                 | 首頁 Hero、角色區塊與頁尾轉換按鈕點擊（對齊線上既有 `HOMEPAGE_CTA_CLICK_EVENT` 名稱以維持 BigQuery 歷史連續性）                                                                            |
| `mentor_pool_filter_apply`                                                             | `mentor_pool`                           | `PopularPositionChips.tsx` (`popular_positions`), `MentorFilterDropdown.tsx` (`filter_dropdown`) | `filter_type` (`popular_position` \| `filter_skills` \| `filter_topics` \| `filter_industries` \| `none`), `filter_value`, `button_id`, `button_location` | 點擊熱門職位快篩標籤或篩選下拉選單「套用」（下拉傳目錄代碼、熱門標籤傳公開職稱，絕不傳搜尋列關鍵字；網址帶入的值不會比對目錄，見 §6.5）。下拉「套用」的多值長度與 BigQuery 拆值規則見 §6.5 |
| `button_click` (`mentor_pool_filter_dropdown_open` / `mentor_pool_dropdown_clear_all`) | `mentor_pool`                           | `MentorFilterDropdown.tsx` (`filter_bar` / `filter_dropdown`)                                    | `button_id`, `button_location`, `page_path`                                                                                                               | 開啟導師篩選下拉選單（`filter_bar`）或點擊選單內「清除全部」（`filter_dropdown`）                                                                                                          |
| `mentor_pool_filter_remove`                                                            | `mentor_pool`                           | `src/app/mentor-pool/ui.tsx` (`active_filter_badges`)                                            | `filter_type`, `filter_value`, `button_id`, `button_location`                                                                                             | 點擊已選篩選條件膠囊之移除按鈕                                                                                                                                                             |
| `mentor_pool_clear_all_filters_click`                                                  | —                                       | `useMentorPoolFilters.ts`                                                                        | —                                                                                                                                                         | 空狀態點擊「清除所有條件」重置篩選                                                                                                                                                         |
| `view_search_results`                                                                  | `mentor_pool`                           | `useMentorPool.ts`                                                                               | `result_count`, `has_keyword`, `active_filter_count`                                                                                                      | 關鍵字或篩選條件生效且列表載入完成後觸發（嚴守 Zero-PII 絕不傳送原始搜尋字串）                                                                                                             |
| `mentor_search_zero_results`                                                           | `mentor_pool`                           | `useMentorPool.ts`                                                                               | `has_keyword`, `active_filter_count`, `clarity_playback_url` (選填)                                                                                       | 關鍵字或篩選載入完成且 `result_count === 0` 空狀態曝光時同步觸發                                                                                                                           |
| `auth_gate_triggered`                                                                  | `favorites` / `reservation`             | `useFavoriteMentor.ts`, `MenteeBookingForm.tsx`                                                  | `gate_feature` (`'favorites'` \| `'reservation'`), `trigger_type` (`'impression'` \| `'click_cta'`), `mentor_id`, `clarity_playback_url` (選填)           | 未登入訪客於導師頁看到預約登入提示卡曝光、點擊前往登入或點擊收藏書籤被攔截導頁時觸發                                                                                                       |
| `mentor_card_click`                                                                    | `mentor_pool` / `favorites`             | `src/components/mentor-pool/mentor-card/index.tsx` (`mentor_pool_list` / `favorites_list`)       | `mentor_id` (純數值字串), `link_url` (`/profile/[id]`), `button_id`, `button_location`                                                                    | 於導師池（`mentor_pool`）或「我的收藏」（`favorites`）列表點擊導師卡片進入導師個人頁（嚴禁傳遞導師姓名）                                                                                   |
| `mentor_bookmark_toggle`                                                               | `mentor_pool` / `profile` / `favorites` | `MentorBookmarkButton.tsx` (`useFavoriteMentor.ts`), `useConsumePendingFavorite.ts`              | `mentor_id` (純數值 ID), `action` (`'add'` \| `'remove'`)                                                                                                 | 已登入會員於導師池卡片、導師個人頁或「我的收藏」列表切換書籤（含未登入攔截登入後自動完成收藏），嚴禁夾帶導師姓名或個資                                                                     |
| `button_click` (`favorites_empty_explore_mentors`)                                     | `favorites`                             | `src/app/favorites/ui.tsx` 空狀態 CTA (`favorites_empty_state`)                                  | `button_id`, `button_location` (`'favorites_empty_state'`), `link_url` (`'/mentor-pool'`), `page_path`                                                    | 「我的收藏」空狀態點擊「尋找導師」CTA 前往導師池探索                                                                                                                                       |

### 5.2 導師個人頁與檔案管理 (`profile` / `onboarding`)

| 事件名稱 (`event`)                                                              | `feature`                | 觸發位置                                                                                       | 關鍵參數                                                                                  | 說明                                                                                                             |
| :------------------------------------------------------------------------------ | :----------------------- | :--------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `mentor_bookmark_toggle`                                                        | `profile`                | `src/app/profile/[pageUserId]/ui.tsx` (`MentorBookmarkButton`), `useConsumePendingFavorite.ts` | `mentor_id` (純數值 ID), `action` (`'add'` \| `'remove'`)                                 | 導師個人頁點擊收藏／取消收藏書籤，或訪客點擊書籤登入返回個人頁自動完成收藏（嚴禁夾帶導師姓名或任何 PII）         |
| `profile_tab_click`                                                             | `profile`                | `src/app/profile/[pageUserId]/ui.tsx` (`profile_tabs`)                                         | `tab_name` (`about` \| `feedback`), `mentor_id`, `button_id`                              | 切換導師個人頁「簡介」與「評價」分頁                                                                             |
| `profile_social_link_click`                                                     | `profile`                | `src/app/profile/[pageUserId]/ui.tsx` (`profile_header`)                                       | `platform` (`linkedin` \| `github` \| `website` 等), `mentor_id`, `button_id`             | 點擊導師個人頁外部社群連結（設 `data-analytics-omit-destination="true"` 不送出含個人帳號 slug 之外部網址）       |
| `button_click` (`profile_edit_click` / `profile_become_mentor_click`)           | `profile` / `onboarding` | `src/app/profile/[pageUserId]/ui.tsx` (`profile_header`)                                       | `button_id`, `button_location`, `page_path`                                               | 本人檢視個人頁點擊「編輯個人資訊」或「成為導師」                                                                 |
| `button_click` (`profile_booking_slot_select` / `profile_booking_submit_click`) | `reservation`            | `MenteeBookingForm.tsx` (`profile_booking_card`)                                               | `mentor_id`, `button_id`, `button_location`, `page_path`                                  | 學員於導師個人頁點選可預約時段、點擊「預約時間」送出按鈕（攜帶 `mentor_id`，不記錄提問內容）                     |
| `profile_update_submitted`                                                      | `profile`                | `saveProfile.ts`                                                                               | —                                                                                         | 個人檔案編輯儲存送出（實際完成導師建檔總數以 `#923` 後端 `profiles.is_mentor` 為準）                             |
| `form_validation_failed`                                                        | `profile` / `onboarding` | `useProfileEditorSession.ts`, `useOnboardingForm.ts`                                           | `form_id`, `primary_field`, `invalid_count`, `step` (選填), `clarity_playback_url` (選填) | 客戶端表單驗證擋下送出／下一步時觸發（自動 `clarity('upgrade')`，僅傳白名單欄位代號如 `profile_name`，零輸入值） |
| `feature_opened`                                                                | `profile`                | `ShareProfileDialog.tsx`                                                                       | `dialog` (`'share_profile'`)                                                              | 開啟分享個人檔案彈窗                                                                                             |
| `share_profile_link_copied`                                                     | `profile`                | `ShareProfileDialog.tsx`                                                                       | —                                                                                         | 複製個人檔案分享連結                                                                                             |
| `mentor_no_available_slots`                                                     | `profile`                | `useTrackMentorNoAvailableSlots.ts` (`ProfilePageContainer`)                                   | `mentor_id`, `slot_count` (`0`), `clarity_playback_url` (選填)                            | 受訪導師個人頁時段載入完成（非載入中／錯誤）且當月無可預約日期時按月去重觸發                                     |

> **註（導師收藏隱私與零通知不變量）**：`mentor_bookmark_toggle` 已正式上線，僅在已確認會員身分實際發起收藏切換（或未登入攔截完成登入後自動寫入收藏）時送出，以 `feature`（`'mentor_pool'` \| `'profile'` \| `'favorites'`）區分觸發來源模組，事件參數嚴格限制為純數值 `mentor_id` 與 `action`（`'add'` \| `'remove'`），絕不夾帶導師姓名、會員姓名或 Email；且收藏行為純屬私人書籤，不觸發任何站內通知、新時段通知或外部 Email。

### 5.3 認證與註冊引導 (`auth` / `onboarding`)

| 事件名稱 (`event`)                                                                | `feature`    | 觸發位置                                                                         | 關鍵參數                                                                                                       | 說明                                                                                                       |
| :-------------------------------------------------------------------------------- | :----------- | :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| `auth_oauth_started`                                                              | `auth`       | `sessionLifecycle.ts` (`useGoogleAuth.ts`)                                       | `method` (`Google`), `flow` (`login` \| `sign_up`)                                                             | 點擊「使用 Google 繼續」跳轉外部授權頁前觸發，用於衡量外部內建瀏覽器（LINE / IG）跳離未歸流失率            |
| `sign_up_started`                                                                 | `auth`       | `sessionLifecycle.ts` (`useSignUpForm.ts`)                                       | `user_role` (`guest`)                                                                                          | 進入註冊表單頁啟動註冊流程（不記錄 Email）                                                                 |
| `sign_up`                                                                         | `auth`       | `sessionLifecycle.ts` (`useSignUpForm.ts`, `useGoogleOAuthCallback.ts` `SIGNUP`) | `method` (`Email` \| `Google`), `user_role` (`guest`)                                                          | GA4 標準註冊完成事件（供流量管道歸因；全站真實註冊總數以 `#923` 後端 `accounts` 為準）                     |
| `login`                                                                           | `auth`       | `sessionLifecycle.ts` (`useSignInForm.ts`, `useGoogleOAuthCallback.ts` `LOGIN`)  | `method` (`Email` \| `Google`), `user_role` (`mentee` \| `mentor`), `user_id`                                  | GA4 標準登入成功事件（同步綁定內部 `user_id`，嚴禁記錄 Email；帳號刪除時呼叫 `clearAnalyticsUser()` 清除） |
| `email_verified`                                                                  | `auth`       | `sessionLifecycle.ts` (`useConfirmRegister.ts`)                                  | —                                                                                                              | 點擊註冊驗證信連結成功開通帳號                                                                             |
| `auth_flow_failed`                                                                | `auth`       | `sessionLifecycle.ts` (`authLifecycle`)                                          | `flow` (`login` \| `sign_up` \| `oauth_google` \| `email_verify`), `error_type`, `clarity_playback_url` (選填) | 認證與驗證流程失敗診斷（自動呼叫 `clarity('upgrade')` 保留錄影，絕不記錄 Email 或錯誤訊息內文）            |
| `onboarding_step_viewed` / `onboarding_step_1_completed` ~ `onboarding_completed` | `onboarding` | `useOnboardingForm.ts`, `saveProfile.ts`                                         | `step` (`1`..`5`)                                                                                              | 新手引導各步驟曝光、完成與最終完賽（全站建檔總人數以 `#923` 後端 `profiles` 為準）                         |

### 5.4 預約流程、Google Meet 進入與系統監控 (`reservation` / `feedback` / `performance`)

| 事件名稱 (`event`)                                               | `feature`     | 觸發位置                                                                                                                                                                  | 關鍵參數                                                                                                                        | 說明                                                                                                                                                                      |
| :--------------------------------------------------------------- | :------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `reservation_signin_prompt_click`                                | `reservation` | `MenteeBookingForm.tsx`                                                                                                                                                   | `mentor_id` (選填)                                                                                                              | 未登入訪客於導師頁點擊「前往登入」以進行預約                                                                                                                              |
| `reservation_booking_confirmed`                                  | `reservation` | `useBookingConfirmation.ts`                                                                                                                                               | `mentor_id`                                                                                                                     | 學員送出預約申請成功（供流量來源歸因；預約總數與接受／拒絕／取消結果以 `#923` 後端資料表為準）                                                                            |
| `booking_submit_failed`                                          | `reservation` | `useBookingConfirmation.ts`                                                                                                                                               | `mentor_id`, `error_type` (`slot_conflict` \| `api_error`), `clarity_playback_url` (選填)                                       | 預約申請送出失敗（自動呼叫 `clarity('upgrade')` 保留錄影）                                                                                                                |
| `reservation_join_meet_click`                                    | `reservation` | `JoinMeetButton.tsx`（`ReservationCard` 與 `ConfirmedReservationDialog` 共用）                                                                                            | `source_role` (`mentor` \| `mentee`), `button_location` (`reservation_card` \| `confirmed_reservation_dialog`), `button_id`     | 點擊「加入 Google Meet」按鈕（若後端連結未就緒失敗，由 `useReservationMeetLink.ts` 呼叫 `upgradeClaritySession('meet_link_fetch_failed')`）                               |
| `reservation_tab_changed`                                        | `reservation` | `ReservationDashboard.tsx`                                                                                                                                                | `role`, `tab`                                                                                                                   | 預約管理頁籤切換                                                                                                                                                          |
| `feature_opened`                                                 | `reservation` | `MentorScheduleDialog.tsx`, `AcceptReservationDialog.tsx`, `ReservationReasonDialog.tsx`（`CancelReservationDialog` / `RejectReservationDialog`）, `QuickReplyDialog.tsx` | `dialog` (`'mentor_schedule'` \| `'accept_reservation'` \| `'cancel_reservation'` \| `'reject_reservation'` \| `'quick_reply'`) | 開啟排程設定、預約接受／取消／婉拒確認彈窗或日曆快速回覆彈窗；決策失敗僅呼叫 `upgradeClaritySession('reservation_decision_failed')`（`executeReservationDecision`，#977） |
| `reservation_schedule_saved`                                     | `reservation` | `MentorScheduleDialog.tsx`                                                                                                                                                | `slot_count`                                                                                                                    | 導師儲存可預約時段操作紀錄（失敗時呼叫 `upgradeClaritySession('schedule_save_failed')`；即時剩餘時段庫存以排程 API 為準）                                                 |
| `reservation_profile_viewed` / `reservation_conversation_opened` | `reservation` | `ReservationList.tsx`, `ReservationConversationDialog.tsx`                                                                                                                | `source_role`, `message_count` (對話), `reservation_id` (對話，僅留 BigQuery)                                                   | 從預約卡片檢視對方檔案或開啟對話紀錄彈窗                                                                                                                                  |
| `feedback_prompt_shown` / `feedback_prompt_dismissed`            | `feedback`    | `usePendingFeedbackQueue.ts`                                                                                                                                              | `pending_count` (曝光), `skipped_count` (關閉)                                                                                  | 登入後待填課後評價自動彈窗曝光與未送出直接關閉／略過（評估自動彈窗打擾率）                                                                                                |
| `reservation_feedback_submitted`                                 | `reservation` | `usePendingFeedbackQueue.ts`, `useReservationActions.ts`                                                                                                                  | `meeting_happened`                                                                                                              | 送出課後評價（實際評分、完課率與未出席原因統計統一以 `#739` 後端 `meeting_attendance_reports` 為準）                                                                      |
| `feedback_open`                                                  | —             | `useHeaderNavigation.ts`                                                                                                                                                  | —                                                                                                                               | 點擊外部「提供回饋」表單連結                                                                                                                                              |
| `performance_*_measured`                                         | `performance` | `WebVitalsReporter.tsx`                                                                                                                                                   | `raw_value`, `rating`                                                                                                           | Core Web Vitals 效能指標（`skipClarity: true`）                                                                                                                           |

---

## 6. GA4 Custom Dimensions 與 User-ID 設定對照表

於 Google Analytics 4 後台（`Admin` → `Data display` → `Custom definitions` → `Custom dimensions` / `Custom metrics`）建立報表與探索漏斗時，請依下表註冊對應參數：

### 6.1 內建跨裝置身分識別（GA4 Built-in User-ID & Event Identity）

| 參數名稱 (`Parameter`) | GA4 後台機制 / 維度名稱 | 範圍 (`Scope`)            | 允許值 / 格式範例                            | 用途與個資防護規範                                                                                     |
| :--------------------- | :---------------------- | :------------------------ | :------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `user_id`              | Built-in `User-ID`      | Identity (`config`+Event) | 內部純數值字串（如 `'999998'`）／登出 `null` | 綁定 NextAuth `session.user.id` 支援跨裝置去重歸因；嚴禁傳遞 Email、姓名或 Token，登出時設 `null` 清除 |

### 6.2 低基數自訂維度對照表（GA4 Admin Custom Dimensions — 嚴控 50 維度配額）

> **配額保護規範**：GA4 標準版僅提供 50 個事件層級自訂維度，需預留額度予後續 `#831` 付費方案與電子商務漏斗。僅將下方**低基數（Low-Cardinality）枚舉維度**註冊於 GA4 UI；高基數識別碼（見 6.4）一律留在 BigQuery `event_params` 查詢，嚴禁註冊進 GA4 UI。

| 參數名稱 (`Event Parameter`) | 建議維度名稱 (`Dimension Name`) | 範圍 (`Scope`) | 允許值 / 範例                                                                                                                             | 對應事件與業務用途                                                     |
| :--------------------------- | :------------------------------ | :------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------- |
| `user_role`                  | User Role                       | Event          | `'mentee'` \| `'mentor'` \| `'guest'`                                                                                                     | 全站事件與 `config` 共通會員角色分群（學員／導師／未登入訪客）         |
| `method`                     | Auth Method                     | Event          | `'Google'` \| `'Email'`                                                                                                                   | `login`、`sign_up`、`auth_oauth_started` 認證管道歸因                  |
| `flow`                       | Auth Flow                       | Event          | `'login'` \| `'sign_up'` \| `'oauth_google'` \| `'email_verify'`                                                                          | `auth_oauth_started`、`auth_flow_failed` 認證子流程分群                |
| `error_type`                 | Error Type                      | Event          | `'slot_conflict'` \| `'api_error'` \| `'confirm_token'` 等枚舉                                                                            | `booking_submit_failed`、`auth_flow_failed` 失敗原因分群               |
| `gate_feature`               | Auth Gate Feature               | Event          | `'favorites'` \| `'reservation'`                                                                                                          | `auth_gate_triggered` 未登入攔截模組                                   |
| `trigger_type`               | Gate Trigger Type               | Event          | `'impression'` \| `'click_cta'`                                                                                                           | `auth_gate_triggered` 提示曝光與點擊轉換對照                           |
| `has_keyword`                | Has Search Keyword              | Event          | `'true'` \| `'false'`                                                                                                                     | `view_search_results`、`mentor_search_zero_results` 是否搭配關鍵字搜尋 |
| `form_id`                    | Form ID                         | Event          | `'profile_edit'` \| `'mentor_onboarding'` \| `'mentee_onboarding'`                                                                        | `form_validation_failed` 卡關表單識別                                  |
| `primary_field`              | Primary Invalid Field           | Event          | `'profile_name'` \| `'avatar'` \| `'work_experiences'` \| `'want_topic'` 等白名單代號                                                     | `form_validation_failed` 首要驗證未過欄位代號（嚴禁含輸入值）          |
| `feature`                    | Feature Domain                  | Event          | `'auth'` \| `'onboarding'` \| `'mentor_pool'` \| `'profile'` \| `'favorites'` \| `'reservation'` 等 10 類                                 | 全站產品模組與業務功能分群                                             |
| `button_id`                  | Button ID                       | Event          | `'header_signin'`、`'mentor_card'`、`'user_menu_my_favorites'`、`'favorites_empty_explore_mentors'`                                       | 宣告式 `[data-analytics-click]` 與 `trackButtonClick` 互動元件識別碼   |
| `button_location`            | Button Location                 | Event          | `'header'`、`'mobile_menu'`、`'mentor_pool_list'`、`'favorites_list'`、`'favorites_empty_state'`                                          | 按鈕所在頁面區塊或容器位置                                             |
| `link_url`                   | Sanitized Link URL              | Event          | `'/mentor-pool'`、`'https://...'`                                                                                                         | 導覽目標路徑／安全外連網址（已自動遞迴清洗敏感參數與個人社群帳號 URL） |
| `page_path`                  | Sanitized Page Path             | Event          | `'/'`、`'/mentor-pool?filter_skills=frontend'`                                                                                            | 事件發生當下經去識別化清洗之站內路徑（自動移除 `?q=` 與憑證參數）      |
| `action`                     | Bookmark Action                 | Event          | `'add'` \| `'remove'`                                                                                                                     | `mentor_bookmark_toggle` 導師收藏切換動作（新增收藏／取消收藏）        |
| `filter_type`                | Mentor Filter Type              | Event          | `'popular_position'` \| `'filter_skills'` \| `'filter_topics'` \| `'filter_industries'` \| `'none'`                                       | 導師池篩選條件類型                                                     |
| `filter_value`               | Mentor Filter Value             | Event          | 目錄代碼或公開熱門職稱字串（絕不含搜尋列關鍵字；下拉多值為逗號串接、屬高基數，網址帶入的值不比對目錄，見 6.5）                            | 導師池套用或移除之篩選項目值                                           |
| `tab_name`                   | Profile Tab Name                | Event          | `'about'` \| `'feedback'`                                                                                                                 | 導師個人頁分頁切換目標                                                 |
| `platform`                   | Social Platform                 | Event          | `'linkedin'` \| `'github'` \| `'website'` 等                                                                                              | 導師個人頁外部連結平台類型（不記錄外部帳號網址本身）                   |
| `cta`                        | Landing CTA ID                  | Event          | `'hero'`、`'shared'`、`'closing'`                                                                                                         | `homepage_cta_click` 首頁轉換按鈕區塊識別碼                            |
| `variant`                    | Landing CTA Variant             | Event          | `'hero'` \| `'role'` \| `'closing'`                                                                                                       | `homepage_cta_click` 首頁 CTA 版位類型                                 |
| `label`                      | Landing CTA Label               | Event          | `'加入 X-Talent'`、`'尋找導師'`、`'成為導師'`、`'開放預約時段'`                                                                           | `homepage_cta_click` 受控文案標籤（不含使用者輸入內容）                |
| `dialog`                     | Dialog Identifier               | Event          | `'share_profile'` \| `'mentor_schedule'` \| `'accept_reservation'` \| `'cancel_reservation'` \| `'reject_reservation'` \| `'quick_reply'` | `feature_opened` 開啟之業務彈窗識別碼                                  |
| `role`                       | Funnel Target Role              | Event          | `'mentee'` \| `'mentor'`                                                                                                                  | `reservation_tab_changed` 操作當下對應之業務角色視角                   |
| `source_role`                | Reservation Source Role         | Event          | `'mentee'` \| `'mentor'`                                                                                                                  | `reservation_join_meet_click`、預約對話與檔案檢視之發起方角色          |
| `tab`                        | Reservation Status Tab          | Event          | `'upcoming'` \| `'pending'` \| `'history'`                                                                                                | 預約管理列表頁籤狀態                                                   |
| `meeting_happened`           | Meeting Happened                | Event          | `'true'` \| `'false'`                                                                                                                     | `reservation_feedback_submitted` 回報會談是否進行                      |
| `rating`                     | Web Vital Rating                | Event          | `'good'` \| `'needs-improvement'` \| `'poor'`                                                                                             | Core Web Vitals 效能分級                                               |

### 6.3 自訂指標對照表（Custom Metrics，選用）

| 參數名稱 (`Event Parameter`) | 建議指標名稱 (`Metric Name`) | 範圍 (`Scope`) | 測量單位 (`Unit`)       | 對應事件與說明                                                 |
| :--------------------------- | :--------------------------- | :------------- | :---------------------- | :------------------------------------------------------------- |
| `percent_scrolled`           | Percent Scrolled             | Event          | Standard                | `scroll_depth` 分段滾動百分比（`25`、`50`、`75`、`100`）       |
| `result_count`               | Search Result Count          | Event          | Standard                | `view_search_results` 導師池篩選／搜尋結果筆數                 |
| `active_filter_count`        | Active Filter Count          | Event          | Standard                | `view_search_results`、`mentor_search_zero_results` 條件數     |
| `invalid_count`              | Invalid Field Count          | Event          | Standard                | `form_validation_failed` 單次送出未通過驗證之欄位數            |
| `step`                       | Onboarding Step Number       | Event          | Standard                | `onboarding_step_viewed`、`form_validation_failed` 步驟編號    |
| `pending_count`              | Pending Feedback Count       | Event          | Standard                | `feedback_prompt_shown` 登入自動彈窗待填筆數                   |
| `skipped_count`              | Skipped Feedback Count       | Event          | Standard                | `feedback_prompt_dismissed` 未送出即關閉／略過之待填筆數       |
| `message_count`              | Conversation Message Count   | Event          | Standard                | `reservation_conversation_opened` 預約對話訊息筆數             |
| `slot_count`                 | Schedule Slot Count          | Event          | Standard                | `reservation_schedule_saved`、`mentor_no_available_slots` 數值 |
| `raw_value`                  | Web Vital Raw Value          | Event          | Milliseconds / Standard | `performance_*_measured` Core Web Vitals 原始量測數值          |

### 6.4 BigQuery 專屬原始欄位（高基數欄位，嚴禁於 GA4 UI 註冊為 Custom Dimension）

以下參數隨事件直通 BigQuery 每日匯出表之 `event_params`，供 SQL 關聯後端資料表與開啟重播診斷；因基數過高，**請勿在 GA4 Admin 註冊為自訂維度**（否則會觸發 GA4 `(other)` 列壓縮並耗盡配額）：

| 參數名稱 (`Event Parameter`) | 允許值範例                                                       | BigQuery 用途說明                                                        |
| :--------------------------- | :--------------------------------------------------------------- | :----------------------------------------------------------------------- |
| `mentor_id`                  | 純數值或純數值字串（如 `'7482008160728084'`）                    | 於 BigQuery 關聯導師卡片點擊、無時段曝光、書籤切換與預約目標導師         |
| `reservation_id`             | 純數值或識別字串                                                 | `reservation_conversation_opened` 於 BigQuery 關聯對話互動               |
| `clarity_playback_url`       | `'https://clarity.microsoft.com/player/<proj>/<user>/<session>'` | 流失與驗證失敗診斷事件直通 Clarity 重播連結（`x-talent-analytics` 串接） |

### 6.5 導師池篩選「套用」多值參數的長度與拆值規則（X-Tracker #1041）

`mentor_pool_filter_apply`（`button_id=mentor_pool_filter_apply`，`MentorFilterDropdown.tsx` 的「套用」）的 `filter_type`／`filter_value` 是**逗號串成的多值字串**，由 `mentorPoolQuery.ts` 的 `buildFilterApplyAnalyticsAttrs` 產生。送出格式維持不變，在 BigQuery 拆值。

**長度（2026-12-19 以正式站 zh_TW 標籤目錄量測；目錄新增或改名代碼時需重量）**

| 情境                                                      | `filter_type` | `filter_value`                                                                                     |
| :-------------------------------------------------------- | :------------ | :------------------------------------------------------------------------------------------------- |
| 下拉選單（每個維度只能選一個），三個維度都選最長代碼      | 45 字元       | 85 字元（`stakeholder_management,project_management_practice,transportation_logistics_warehouse`） |
| 各維度最長代碼                                            | —             | 技能 22、主題 27、產業 34 字元                                                                     |
| 網址手動帶多個值（如 `?filter_skills=a,b`）後再按「套用」 | 最多 45 字元  | **可能超過 100 字元**（實測 132 字元原樣送出）                                                     |

GA4 事件參數值上限 100 字元，超過時可能被截斷或無法完整收集（官方文件只寫上限，未說明 BigQuery 會留下什麼，需上線後實測）。正常用下拉選單操作不會超過；只有網址帶多個值時可能超過。後端 `tags.subject_group` 欄位上限 40 字元，若日後新增更長的代碼，三個維度合計也可能超過 100（3 × 40 + 2 = 122）。

**拆值規則**

- **每次「套用」送出草稿裡的全部條件**，不只這次新增的；沒有改動直接按「套用」也會再送一次。
- **類型與值各自攤平**：`filter_type` 列出有值的維度，`filter_value` 把所有維度的值依序串起來；同一維度內的值維持網址原本的順序（送 API 的值會排序，分析參數不會）。同一維度有多個值時（只會來自網址），兩者個數對不上，**不能用位置一一對回**。
- **類型的順序不固定**：網址既有的維度以技能→主題→產業排在前面；在這次開啟的下拉裡新加的維度接在後面（例如原本沒有條件，先選產業再選技能，會是 `filter_industries,filter_skills`）。
- **要知道某個值屬於哪個維度**：用代碼對回標籤目錄（目前技能、主題、產業三組代碼沒有重複，可唯一對回），不要靠位置。
- **沒有任何條件時按「套用」**（清空後套用，或從沒選過直接按）：`filter_type=none`、`filter_value=cleared`，不是篩選主題，排行時排除。
- **重複值**：同一維度內的重複值送出前已去重；不同維度間不去重。
- **熱門職位標籤**（`button_id=mentor_pool_popular_chip`）也用同一個事件名稱，但 `filter_type=popular_position`、`filter_value` 是公開職稱文字；統計篩選主題時用 `button_id` 分開。
- **高基數**：逗號串接後的組合很多（光合法組合就有約 9 千種），GA4 介面上的 `filter_value` 自訂維度不適合拿來排行，請用 BigQuery 拆值。

**網址帶入的值不會比對目錄（既有隱私缺陷，X-Tracker #1047 修正）**

`filter_value` 直接取自網址，送出前不會檢查是否為目錄代碼。`sanitizeAnalyticsMetadata` 只會在值含 email、JWT、Bearer token 或特殊 URI 時，**整個丟掉 `filter_value` 參數**（同一字串裡的合法代碼一起消失，事件仍帶 `filter_type` 送出）。因此有人手動改網址或點別人做好的連結（例如在篩選參數放姓名、電話），這段文字會原樣進到 GA4／BigQuery。`mentor_pool_filter_remove` 有相同情形；而且分析用網址清洗不擋這三個篩選參數，所以**不按任何按鈕，頁面事件的 `page_location` 也會帶出去**。BigQuery 用目錄過濾只能讓排行乾淨，不能撤回已送出的資料；送出前的防護由 #1047 處理。

**標籤目錄表 `<catalog_table>`**（欄位 `dimension`、`code`）

| `dimension`         | `code` 來源                                                                            |
| :------------------ | :------------------------------------------------------------------------------------- |
| `filter_skills`     | 正式技能下拉目錄的 leaves（`have_skill` 有 `parent_subject_group` 的 `subject_group`） |
| `filter_topics`     | 正式主題下拉目錄的 leaves（`have_topic`）                                              |
| `filter_industries` | 正式產業下拉目錄（`kind='industry'`）                                                  |

目錄要用**與分析期間相符的快照**並記下生效日期：代碼日後刪除或改名時，拿最新目錄去對歷史事件，會把當時合法的資料判成不在目錄。不要把代碼寫死在查詢裡。

**能做到與做不到**：排行是「可依目錄推定維度的代碼出現排行」。攤平格式本身不可逆，例如技能 A＋主題 B、C 和技能 A、B＋主題 C 都會送成 `filter_skills,filter_topics`／`A,B,C`，BigQuery 只能依目錄推定 B 的維度，無法還原使用者當時在網址上怎麼帶。

**BigQuery 範例**（BigQuery 多段腳本，三段加最後的 DROP TABLE 一起執行；`<project>`、`<property_id>`、日期、`<catalog_table>` 自行替換）

第一段：把每筆下拉「套用」分成互斥的類別，排行與資料品質缺口共用同一套規則。

```sql
CREATE TEMP TABLE classified_applies AS
WITH applies AS (
  SELECT
    user_pseudo_id,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'button_id') AS button_id,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'filter_type') AS filter_type,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'filter_value') AS filter_value
  FROM `<project>.analytics_<property_id>.events_*`
  WHERE _TABLE_SUFFIX BETWEEN '20261201' AND '20261231'
    AND event_name = 'mentor_pool_filter_apply'
),
-- 同一代碼只能對應一個維度；目錄重複列不會放大次數，跨維度重複的代碼視為無法解碼
catalog_map AS (
  SELECT ARRAY(
    SELECT AS STRUCT
      code,
      IF(COUNT(DISTINCT dimension) = 1, MIN(dimension), NULL) AS dimension
    FROM `<catalog_table>`
    WHERE code IS NOT NULL
      AND code != ''
      AND dimension IN ('filter_skills', 'filter_topics', 'filter_industries')
    GROUP BY code
  ) AS entries
),
dropdown AS (
  SELECT
    user_pseudo_id,
    filter_type,
    filter_value,
    SPLIT(COALESCE(filter_value, ''), ',') AS tokens
  FROM applies
  -- 熱門職位標籤用同一個事件名稱，button_id 是 mentor_pool_popular_chip
  WHERE button_id = 'mentor_pool_filter_apply'
),
mapped AS (
  SELECT
    d.*,
    ARRAY(
      SELECT AS STRUCT
        token AS code,
        pos,
        (SELECT c.dimension FROM UNNEST(cm.entries) AS c WHERE c.code = token) AS dimension
      FROM UNNEST(d.tokens) AS token WITH OFFSET AS pos
      ORDER BY pos
    ) AS decoded
  FROM dropdown AS d
  CROSS JOIN catalog_map AS cm
),
validated AS (
  SELECT
    *,
    -- 依值的順序壓縮連續相同的維度，得到目錄推定的 filter_type
    ARRAY_TO_STRING(
      ARRAY(
        SELECT dimension
        FROM (
          SELECT dimension, pos, LAG(dimension) OVER (ORDER BY pos) AS previous_dimension
          FROM UNNEST(decoded)
        )
        WHERE dimension IS DISTINCT FROM previous_dimension
        ORDER BY pos
      ),
      ','
    ) AS inferred_filter_type
  FROM mapped
)
SELECT
  user_pseudo_id,
  -- 只保留可排行事件的代碼，不合法的原始值不複製進暫存表（可能含個資）
  IF(quality_status = 'ok', decoded, []) AS decoded,
  quality_status
FROM (
SELECT
  user_pseudo_id,
  decoded,
  CASE
    WHEN filter_type IS NULL OR filter_type = '' THEN 'missing_type'
    -- 缺值：超長未被記錄，或含 email 等被前端整個丟掉
    WHEN filter_value IS NULL THEN 'missing_value'
    WHEN filter_type = 'none' AND filter_value = 'cleared' THEN 'cleared'
    WHEN filter_type = 'none' OR filter_value = '' OR filter_value = 'cleared' THEN 'invalid_shape'
    -- 長度到 100 視為可能被截斷（GA4 實際行為待實測）
    WHEN LENGTH(filter_value) >= 100 THEN 'maybe_truncated'
    WHEN EXISTS (SELECT 1 FROM UNNEST(decoded) AS item WHERE item.dimension IS NULL) THEN 'not_in_catalog'
    -- 目錄代碼全域唯一，同一筆出現重複值視為異常
    WHEN (SELECT COUNT(DISTINCT token) FROM UNNEST(tokens) AS token) != ARRAY_LENGTH(tokens) THEN 'invalid_shape'
    -- filter_type 裡同一維度出現兩次（正常前端不會產生）
    WHEN (SELECT COUNT(DISTINCT t) FROM UNNEST(SPLIT(filter_type, ',')) AS t)
      != ARRAY_LENGTH(SPLIT(filter_type, ',')) THEN 'invalid_shape'
    -- 代碼放在錯誤的維度（例：filter_skills 帶主題代碼）
    WHEN inferred_filter_type IS DISTINCT FROM filter_type THEN 'invalid_shape'
    ELSE 'ok'
  END AS quality_status
FROM validated
);
```

第二段：熱門篩選主題排行（只用 `ok`）。

```sql
SELECT
  item.dimension,
  item.code,
  COUNT(DISTINCT d.user_pseudo_id) AS users,
  COUNT(*) AS applies_including_code
FROM classified_applies AS d
CROSS JOIN UNNEST(d.decoded) AS item
WHERE d.quality_status = 'ok'
GROUP BY item.dimension, item.code
ORDER BY users DESC, applies_including_code DESC;
```

- `users` 是不重複的 `user_pseudo_id`（受瀏覽器、裝置、Cookie、同意狀態影響），不是會員人數。
- `applies_including_code` 是「含該代碼的套用次數」：每次套用都帶上既有條件，同一條件會重複計入，排行以 `users` 為主。

第三段：資料品質缺口。各類別互斥，`total_dropdown_applies = cleared_events + rankable_events + total_quality_gap_events`。

```sql
SELECT
  COUNT(*) AS total_dropdown_applies,
  COUNTIF(quality_status = 'cleared') AS cleared_events,
  COUNTIF(quality_status = 'ok') AS rankable_events,
  COUNTIF(quality_status = 'missing_type') AS missing_type_events,
  COUNTIF(quality_status = 'missing_value') AS missing_value_events,
  COUNTIF(quality_status = 'maybe_truncated') AS maybe_truncated_events,
  COUNTIF(quality_status = 'not_in_catalog') AS not_in_catalog_events,
  COUNTIF(quality_status = 'invalid_shape') AS invalid_shape_events,
  COUNTIF(quality_status NOT IN ('ok', 'cleared')) AS total_quality_gap_events,
  SAFE_DIVIDE(
    COUNTIF(quality_status NOT IN ('ok', 'cleared')),
    COUNTIF(quality_status != 'cleared')
  ) AS nonempty_quality_gap_rate,
  COUNTIF(user_pseudo_id IS NULL) AS missing_pseudo_id_events
FROM classified_applies;
```

跑完後執行 `DROP TABLE classified_applies;`。BigQuery 不支援對 `CREATE TEMP TABLE` 做 dry-run；要預估掃描量，把第一段去掉 `CREATE TEMP TABLE ... AS` 只 dry-run 裡面的查詢。`mapped` 的相關子查詢若遇到「Correlated subqueries ... not supported unless they can be de-correlated」，改成 `LEFT JOIN UNNEST(cm.entries) AS c ON c.code = token`（`catalog_map` 已保證每個代碼最多一列）。

缺少 `button_id` 的 `mentor_pool_filter_apply` 事件分不出是下拉還是熱門職位標籤，不放進上面的分母；需要時在原始事件層另計（`button_id IS NULL` 的筆數）。

---

## 7. 驗證與回歸測試方式

1. **瀏覽器本地驗證**：開啟 DevTools Console 檢視 `window.dataLayer`，或在 GA4 DebugView 觀察會員登入後 `config` 與各事件攜帶內部 `user_id` 與 `user_role`、`login` / `sign_up` 攜帶 `method`（`Google` \| `Email`），以及點擊「登出」後 `user_id: null` 與 `user_role: 'guest'` 清除紀錄。
2. **自動化測試覆蓋**：
   - **單元測試**：見 `src/app/layout.test.tsx`、`src/lib/analytics.test.ts`、`src/lib/analyticsClarity919.test.ts`、`src/lib/telemetrySessionCoordinator.test.ts`、`src/lib/sentrySanitize.test.ts`、`src/components/PageViewTracker.test.tsx`、`src/components/SessionErrorWatcher.test.tsx`、`src/hooks/auth/useSignInForm.test.ts`、`src/hooks/auth/useSignUpForm.test.ts`、`src/hooks/auth/useGoogleAuth.test.ts`、`src/hooks/auth/useDeleteAccountForm.test.ts`、`src/app/auth/google/callback/redirect/container.test.tsx`、`src/hooks/layout/useHeaderNavigation.test.ts`、`src/hooks/user/onboarding/useOnboardingForm.test.ts`、`src/hooks/user/profile/useProfileEditorSession.test.tsx`、`src/hooks/user/profile/useBackgroundAvatarUpload.test.ts`、`src/hooks/user/reservation/usePendingFeedbackQueue.test.tsx`、`src/hooks/user/reservation/useReservationMeetLink.test.ts`、`src/components/layout/Header/Header.test.tsx`、`src/components/layout/Header/NotificationBell.test.tsx`、`src/components/profile/avatar-card/AvatarCard.test.tsx`、`src/components/filter/MentorFilterDropdown.test.tsx`、`src/components/profile/reservation/BookingForm.test.tsx`、`src/components/profile/reservation/MentorScheduleDialog.test.tsx`、`src/components/reservation/JoinMeetButton.test.tsx`、`src/components/favorites/MentorBookmarkButton.test.tsx` 與 `src/hooks/favorites/useConsumePendingFavorite.test.tsx`。
   - **Playwright E2E**：見 `e2e/tests/public/ga4-analytics.spec.ts`、`e2e/tests/public/ga4-user-identity.spec.ts` 與 `e2e/tests/profile/favorites-analytics-and-sync.spec.ts`，自動化驗證初次進站與 SPA `page_view`、分段滾動 `scroll_depth`、導師池篩選／卡片埋點、導師收藏 `mentor_bookmark_toggle` 跨頁同步與鍵盤無障礙操作、會員登入 `user_id` / `user_role` 綁定與事件附帶、登出 `user_id: null` 清除、`login` / `sign_up`（`Google` \| `Email`）事件收斂，以及全程個資零外洩防線。
