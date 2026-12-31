這份文件收錄「不會寫在單一 ticket 裡、但整個平台都要遵守」的業務規則（domain invariants）。目的是讓 Business Logic Reviewer 不需要靠 tribal knowledge，也能判斷一個 PR 是不是做了「技術上邏輯正確、但業務上根本不該存在」的事。

> **這份檔案被 `X-Talent-Tracker` 的 `ai-ticket-review` 跨 repo 讀取（見 [`context-manifest.json`](./context-manifest.json) 的 `externalConsumers`）。搬動或改名這份檔案前，先同步更新該 repo 的 `config/context-manifest.json`，否則對方的 workflow 會直接 fail。**

**最後核對：2026-12-23**，對照 `develop`（`4ae76e4`）。**審查 PR 時，diff 違反這裡的規則就要回報，不可因為 diff 這樣寫就當作規則已改。** 只有在規則跟 `develop` 既有程式碼（不含這次 diff）對不上時，才視為文件過時，由維護者更新。

**維護方式**：只要 AI reviewer（或人類 reviewer）事後發現漏掉一個「因為不懂平台業務規則而犯的錯」，就把那條規則寫進來，避免同一類錯誤在下一個 PR 又發生一次。每條規則都要附上「為什麼」跟「reviewer 該怎麼做」，單純條列規則但沒有依據，之後很容易被誤用或誤判成過時。

---

## 角色與 Onboarding

- **註冊後的 Onboarding（`/auth/onboarding`，`src/app/auth/onboarding/**`、`src/components/onboarding/**`）目前只有 mentee 會走過；mentor 分支由 `NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2` 關著。** `isDualTrackV2Enabled()` 在所有環境預設 `false`，只有明確設成 `'true'` 才開。關閉時 `useOnboardingForm` 會把 role 強制成 `mentee`，畫面是 4 步驟的 `MenteeOnboardingWizard`（個人資料 → 職涯背景 → 探索職位 → 交流偏好）。
  - **因此**：這裡的 mentor 分支是「還沒開放的功能」，不是可以隨手刪掉的死路；但開關關著時也不能讓使用者走到。重新開放由 X-Tracker #971 追蹤，前置是後端 #964、#745，以及 #890（Header 角色切換）。
  - **案例**：PR #641「mentor 需強制上傳頭像」曾把同一份檢查加到這個流程；導師建檔的正確位置是 `/profile/[pageUserId]/edit`（見下方「onboarding」有兩個入口的規則）。
  - **Reviewer 該做的事**：只在這個流程（入口 1）內檢查：新增的 mentor 分支若沒有經過 `isDualTrackV2Enabled()`，或 diff 直接打開這個開關卻沒有對應 ticket，回報為 Business Rule Violation。

- 角色專屬 UI 在角色 resolve 前不可 render（見 project context）是「時序」問題，跟上面「註冊後 onboarding 目前只有 mentee」是不同層次的規則：前者是「還不知道角色」，後者是「這個流程目前只開放一種角色」，兩者都要檢查，不要混為一談。

- **「onboarding」在這個專案裡其實是兩個語意完全不同的入口，不能只看名字判斷。**
  1. `/auth/onboarding`（`src/app/auth/onboarding/**`）—— 新用戶「註冊後」的初次填寫個人資料流程，就是上面那條規則講的、目前只開放 mentee 的那個。
  2. `/profile/[pageUserId]/edit?mentor-onboarding=true` —— 既有使用者「成為導師」的流程。已登入者按任何「成為導師」入口（含首頁 CTA）都會導到這裡，未登入者則導到 `/auth/signup`（`getBecomeMentorHref`）；這個入口不受 dual-track 開關限制。帶這個 query 時顯示 6 步驟的 `MentorOnboardingWizard`（歡迎註冊成為導師 → 基本資料 → 服務與專長 → 工作經驗 → 教育經歷 → 個人連結），表單與儲存流程仍共用 `useProfileEditorSession`；不帶 query 就是一般編輯頁。「成為導師」不會導到 `/auth/onboarding`。
  - **因此**：PR 描述或 ticket 只寫「onboarding」時不能假設是指哪一個，要看 diff 實際動到 `src/app/auth/onboarding/**` 還是 `src/app/profile/[pageUserId]/edit/**` 才能判斷。
  - **案例**：PR #641「mentor 需強制上傳頭像」正確位置是入口 2（`/profile/edit`，該 PR 也確實這樣做了），但同一份 PR 把同樣的邏輯又加了一份到入口 1（`/auth/onboarding`）——很可能就是把這兩個「onboarding」搞混了，這正是本文件最上面那條規則的真正成因。
  - **Reviewer 該做的事**：如果同一個「只該屬於某一邊」的需求同時出現在兩個入口，視為 Misplaced Implementation。

- **Mentee 註冊建檔的必填欄位是姓名（最多 20 字）、地區、年資，以及目標職位、想學技能、想聊主題各至少 1 個、最多 10 個。** 見 `profileSchema.ts` 的 `mode: 'onboarding'` 分支。之後在編輯頁，姓名、地區、年資仍必填（#828），目標職位在 dual-track 關閉時仍必填，技能與主題則不是必填。技能、主題與職位目前互不綁定，要等後端 #964 能按職位儲存。
  - **Reviewer 該做的事**：diff 若讓技能或主題依職位篩選、清空或驗證，先確認後端 #964 是否已完成；沒有就視為 Business Rule Violation。

- **建檔草稿存在 localStorage，以「登入者 × 角色」分開，最後一次儲存後 7 天過期，而且不存上傳的照片。** 見 `src/lib/onboarding/onboardingDraftStorage.ts`：完成建立與登出會清掉草稿，登入時會清掉其他使用者的草稿；session 過期則刻意保留，讓同一個人登入後能繼續填。
  - **因此**：草稿含姓名、自我介紹、經歷等個資，清除規則是隱私保護，不只是快取管理。
  - **Reviewer 該做的事**：diff 若新增草稿欄位、改 key 或改登入登出流程，確認上述清除時機都還在，且沒有把上傳照片寫進去。

---

## Mentor Profile 必填欄位

- **Mentor 的個人檔案（profile edit）比 mentee 多一組必填欄位，而且已經有唯一正確的實作位置：`createProfileFormSchema`（`src/schemas/profileSchema.ts`）。** `isMentor === true` 時強制要求：真人照片（沒有新上傳檔案時，既有頭像不可為空或預設插畫）、`location`、`years_of_experience`、`industry`、`about`、`have_topic`（1 到 10 個）、`have_skill`（1 到 10 個）、`work_experiences`（至少 1 筆）、`educations`（至少 1 筆）。**第一次成為導師**（`isMentorOnboarding`）另外要求 LinkedIn 連結與勾選導師規範；既有導師編輯時這兩項不強制。
  - **因此**：任何新的「mentor 才需要填 XXX」需求，正確做法是改這個 schema，不該在精靈步驟或其他頁面另外刻一份驗證；`mentorOnboardingSteps.ts` 的 `fields` 只決定離開每一步時檢查哪些欄位。
  - **Reviewer 該做的事**：diff 若在 `profileSchema.ts` 以外新增「只有 mentor 才需要」的表單驗證，視為 Misplaced Implementation。若 mentee 被要求填 mentor-only 欄位（真人照片、`about`、`have_topic`、`have_skill`、經歷、學歷、導師規範），或導師可以用預設插畫送出，視為 Business Rule Violation。

---

## 刪除帳號

- **「刪除帳號」由環境變數 `NEXT_PUBLIC_CAN_DELETE_ACCOUNT` 決定，沒有明確設成 `'true'` 就一律關閉。** 見 `src/lib/featureFlags.ts` 的 `isAccountDeletionEnabled()`。入口顯示、XC 與 Google 兩條刪除流程、`authClient.deleteAccount` 都各自再檢查一次。舊的 3 個測試帳號白名單已在 X-Tracker #308 移除。
  - **因此**：這是整個環境的開關，不看是哪個帳號；它也刻意不走 `resolveFeatureFlag` 的「開發環境預設開啟」邏輯。
  - **Reviewer 該做的事**：diff 若重新加回 email 白名單、改成預設開啟，或只在 UI 隱藏入口卻拿掉流程內的檢查，視為 Business Rule Violation。

- **前端把刪除帳號 API 的 409 當成「有未完成或未來的預約」，必須獨立處理，不能併入一般錯誤訊息。** `authClient.deleteAccount` 把 409 轉成 `status: 'blocked_reservations'`，Email／密碼流程在對話框內顯示專屬提示與前往預約管理的連結（`useDeleteAccountForm` 的 `blockedByReservations`）；Google 流程在 `sessionLifecycle` 以 toast 提示並導到 `/reservation/mentee`。兩條都不會走登出或刪除完成的流程。
  - **⚠️ 已知缺口**：截至最後核對，`X-Talent-Backend` `dev` 的 Auth 與 BFF 都沒有檢查預約，也找不到刪除帳號會回 409 的程式碼。前端這個分支有準備好，但實際上不會被觸發，**不能當成「有預約就刪不掉」的保證**。
  - **Reviewer 該做的事**：確認 `blocked_reservations` 分支仍獨立於 success／一般 error。若需求依賴「有預約不能刪帳號」，要先補後端檢查。

---

## 預約（Reservation）狀態與流程

- **只有導師能「接受／拒絕」一筆待回覆的預約請求；學員在同一個 pending 狀態下只有「取消」。** `ReservationList.tsx` 依 `variant === 'pending-mentor'` 分流：`pending-mentor` 渲染拒絕與接受，`pending-mentee` 與 `upcoming` 渲染取消，`history` 沒有這些操作。後端 `_resolve_transition` 也只允許導師接受 PENDING 預約。
  - **因此**：預約請求的決定權在導師手上，學員只能發起或撤回，不能片面「接受」自己發出的邀約。
  - **Reviewer 該做的事**：diff 若在 `pending-mentee` 或學員視角的元件裡加上 Accept/Reject 相關 UI 或呼叫，視為 Business Rule Violation；新增的操作應該走 Cancel 那一支。

- **拒絕與取消預約必須填寫原因才能送出，接受預約的回覆訊息是選填（最多 500 字）。** 唯一的驗證位置是 `src/lib/reservation/executeReservationDecision.ts` 的 `validateReservationDecisionText`；拒絕與取消共用 `ReservationReasonDialog`。
  - **因此**：任何會讓對方預約落空的動作（拒絕、取消）都要求交代理由，這是對另一方的最低限度說明義務；接受則沒有這個負擔。
  - **Reviewer 該做的事**：diff 若把 Reject/Cancel 的必填原因改成選填，或反過來要求 Accept 必填回覆，先確認是不是刻意的產品決策。另外在 dialog 裡重寫一份驗證，視為 Misplaced Implementation。

- **前端送出拒絕與取消時都是 `my_status: 'REJECT'`；要分辨是誰、怎麼取消的，看回傳的 `cancelled_by`。** `cancelled_by` 可能是 `MENTOR`、`MENTEE`、`SYSTEM`，後端舊資料可能沒有值。只看 `cancelled_by` 分不出「導師拒絕待回覆預約」與「導師取消已成立預約」，兩者都是 `MENTOR`；差別在 BFF 回傳的學員側 status，拒絕是 `PENDING`，取消已成立是 `ACCEPT`。學員取消時，待回覆與已成立的回傳完全相同，無法分辨。
  - **Reviewer 該做的事**：diff 若要把「拒絕」和「取消」分開顯示或統計，先確認 BFF 契約有沒有新增欄位，不能從 `my_status` 推斷。

- **「誰取消的」有固定優先順序：後端明確給的 `cancelled_by` 最優先；沒有時才用雙方狀態推斷，而雙方都是 REJECT 時以對方（counterparty）為準。** 見 `src/lib/reservation/reservationLifecyclePolicy.ts` 的 `resolveCancelledBy`。
  - **因此**：這是刻意的優先權設計，不是「先到先得」或「用當前登入者角度判斷」。
  - **Reviewer 該做的事**：diff 涉及取消者判斷時，確認仍使用 `resolveCancelledBy`，而且 `SYSTEM` 不會被參與者狀態蓋掉。

- **導師沒有在預約開始前 24 小時確認，系統會自動取消（`cancelledBy === 'SYSTEM'`）。例外：建立預約的日期與會談日期是同一天（台北時間）時，保留到會談開始為止。** 後端規則見 `X-Talent-Tracker/business-rules/backend.md`。前端標籤是「已自動取消」，並依導師／學員顯示不同說明；即使沒有任何訊息，歷史卡片也要能打開對話看到原因。
  - **Reviewer 該做的事**：diff 若把 `SYSTEM` 併入「已由導師取消」或「已由學員取消」，視為 Business Rule Violation。

- **建立一筆新預約永遠是 `PENDING` 狀態，必須等導師 `ACCEPT` 後才會出現在雙方的「即將到來」列表。** 見 `src/lib/profile/bookingAvailability/submitMenteeBooking.ts`（送出時固定 `my_status: 'PENDING'`）。
  - **因此**：學員選時段送出的當下不代表預約成立，任何「送出=成立」的實作假設都是錯的。
  - **Reviewer 該做的事**：diff 若讓建立預約後直接進 upcoming 列表、或跳過導師確認步驟，視為 Business Rule Violation。

- **同一位導師的時段，只要有一筆 PENDING 或 ACCEPTED 預約重疊，後端就會用 409 擋下新的預約。** 舊版文件寫的「後端沒有擋重複預約」已經不成立。前端用 `isSlotTaken`（已預約或待回覆）停用已知被占用的時段，並把送出時的 409 轉成 `slot_conflict`。
  - **因此**：最後的防線是後端 409。畫面上看起來可選的時段，仍可能在送出時被別人搶先，前端必須保留這條錯誤路徑。
  - **Reviewer 該做的事**：diff 若把 409 併入一般 API 失敗，或讓 PENDING 時段重新變成可選，視為 Business Rule Violation。

- **預約列表用 `cursor`／`next_cursor` 分頁；歷史列表由後端排成最新在前，前端不可重排。** 唯一例外是 `partitionReservationTabSlices` 會把仍留在即將到來／待回覆裡的已取消項目去重後，放到歷史最前面。待回饋佇列（`sortPendingFeedbackOldestFirst`）依結束時間由舊到新排，是另一個清單，不算重排歷史。即將到來與待回覆由前端依開始時間由近到遠排序。`next_cursor === null` 才代表最後一頁，cursor 不可自行組合或解析。
  - **Reviewer 該做的事**：diff 若用筆數推算有沒有下一頁，或在前端重排歷史列表，視為 Business Rule Violation。

---

## 會談回饋（Feedback）與評價

**能不能填、評價公不公開，由後端的 `next_step` 與 `is_public` 決定**（規則見 `X-Talent-Tracker/business-rules/backend.md`）。前端的資格判斷集中在 `src/lib/reservation/reservationLifecyclePolicy.ts`，會排除已取消的預約，不可自行用時間推導，也不可比後端寬鬆。其他檔案只做資料整理，不算重複判斷，例如：`mapReservationFeedbackDto.ts` 正規化 `next_step`；`reservationProjection.ts` 在待回饋項目缺少 `feedback` 時補上預設的 `ANSWER`，並濾掉已回答的項目；`reservationMutations.ts` 在送出後更新畫面上的快取。整個模組由 `isFeedbackEnabled()` 控制。

- **會談結束後，雙方各回答一次「有沒有進行」；只有學員能評分，導師永遠沒有評分步驟。** 已取消的預約不能填回饋。
  - **Reviewer 該做的事**：diff 若讓導師看到評分步驟，或讓已取消的預約進入待回饋清單，視為 Business Rule Violation。

- **學員送出評價後可以不限次數修改分數與文字；「有沒有進行」的回答送出後不能改。** 學員回答「沒有進行」就沒有評價，也沒有東西可以編輯。

- **評價送出後立即公開給導師看，不必等導師回答；只有導師回報「沒有進行」才不公開。** 學員自己回報「沒有進行」時，本來就不能評分。以後端的 `is_public` 為準；前端 `isPublicRatingVisibleToMentor` 除了讀 `rating.isPublic`，還會擋掉「已取消」與「回報沒有進行」的預約，這是多一層保護，不是違規。學員仍看得到自己寫的評價。
  - **Reviewer 該做的事**：diff 若改成「等導師確認才公開」，或把不公開的評價顯示給導師，視為 Business Rule Violation。

- **導師卡片只能反映導師自己的回答，不能透露學員怎麼回答「有沒有進行」。** 見 `resolveMentorOwnAttendance`。
  - **Reviewer 該做的事**：diff 若在導師還沒回答時，用學員的回答推論並顯示結果，視為 Business Rule Violation。

---

## 收藏導師（Favorites）

- **收藏只有自己看得到，而且不能收藏自己；整個模組由 `isFavoritesEnabled()` 控制。** 按鈕在身分還沒確認前不可送出。
- **未登入按收藏會先導去登入，登入後自動補收藏那一位；這個意圖只保留 30 分鐘，登出時清掉。** 見 `src/lib/favorites/pendingFavoriteStorage.ts`。
  - **Reviewer 該做的事**：diff 若改動登入導回、新手引導或登出流程，確認待收藏意圖沒有遺失，也不會套到下一個登入的人身上。

---

## 功能開關（Feature Flags）

- **收藏與回饋沒有設定環境變數時：正式站關閉；本機 `pnpm dev`、staging、PR preview，以及 API 網址結尾為 `/dev` 或 `/dev/api` 的 build（測試站）開啟；其他 build 關閉。** 見 `resolveFeatureFlag`；明確設定 `true`／`1` 或 `false`／`0` 時優先。刪除帳號與 dual-track 不走這套，只認 `true`，所有環境都預設關閉。
  - **因此**：「測試站看得到」不代表正式站會開。
  - **Reviewer 該做的事**：這些功能的新入口、API 呼叫與深層連結都要檢查開關，不能只藏按鈕。

---

## 導師時段管理（Mentor Schedule）同步

- **儲存時段變更是 PUT（新增/更新）優先於 DELETE，PUT 失敗會整批中止、不會再送出 DELETE。** 見 `src/services/mentor-schedule/sync.ts` 的 `syncMonthSchedule` 與其上方註解："PUT failure aborts before DELETE so we don't partially mutate the schedule."
  - **因此**：這是刻意避免「新增失敗但刪除已經生效」造成的半套資料狀態，不是效能考量下可以隨意調整執行順序的地方。
  - **Reviewer 該做的事**：diff 若讓 PUT 與 DELETE 平行送出或反轉順序（多筆 DELETE 之間本來就用 `Promise.all`，不算違規），視為 Business Rule Violation，除非同時說明如何避免部分失敗的資料不一致。

- **多個月份的時段變更是逐月循序送出，前面月份成功不會因為後面月份失敗而回滾。** 見 `syncMonths` 的註解："earlier success is NOT rolled back if a later month fails... Sequential (not parallel) avoids cache write races."
  - **因此**：每個月是獨立的儲存單位，UI 需要能個別呈現「哪幾個月成功、哪幾個月失敗」，不能假設整批操作是全有全無（all-or-nothing）的交易。
  - **Reviewer 該做的事**：diff 若把多月 sync 改成平行執行，或假設一個月失敗代表全部都要復原，視為 Business Rule Violation。

- **新增時段（尤其是「每週重複」批次新增）是原子性的：只要其中一個 occurrence 跟現有時段重疊，整批都會被拒絕，不會只新增沒有衝突的那幾筆。** 見 `src/lib/profile/MonthDraftStore.ts` 的 `add`，`hasAnyOccurrenceOverlap` 為真時直接回傳 `reason: 'OVERLAP'`，不寫入任何一筆。
  - **因此**：使用者看到的「新增失敗」訊息代表這批時段一筆都沒有進到 draft，不會有部分成功的情況需要另外處理。
  - **Reviewer 該做的事**：diff 若讓批次新增變成「逐筆各自判斷是否衝突」，視為 Business Rule Violation，除非產品需求明確要改成部分新增。

---

## 註冊與帳號存取

- **Email/密碼註冊必須勾選同意服務條款才能送出（Zod schema 強制），但 Google OAuth 註冊入口完全沒有這個檢查。** 見 `src/schemas/auth.ts` 的 `hasReadTermsOfService: z.boolean().refine(...)` 只掛在 `SignUpSchema`（email/password 表單）；`src/app/auth/(sign)/(credentials)/signup/page.tsx` 裡的 `GoogleButton` 是獨立按鈕，不受這個 schema 或勾選狀態約束。
  - **因此**：這是兩條註冊路徑法遵要求不一致的已知落差，不是 email 表單刻意比較嚴格——如果同意條款是法遵要求，理論上兩條路徑都該擋。
  - **Reviewer 該做的事**：diff 若修改註冊同意條款相關邏輯，只改了 email/password 表單、沒有一併檢查 Google 註冊入口是否也需要對應機制，要主動提出來讓 Tech Lead 決定是否要補上，不能假設「改了 schema 就等於兩條路徑都合規」。

- **個人檔案編輯頁（`/profile/[pageUserId]/edit`）的存取權限是「pageUserId 必須等於目前登入者的 session id」，不符合就導回首頁，沒有例外（例如管理員代編）。** 見 `src/hooks/user/auth/useProfileAuth.ts`：身分確認後，若不是 `pageUserId` 本人就 `router.push('/')`；身分仍在解析時不導頁。
  - **因此**：任何人都不能編輯別人的個人檔案，這條是前端的頁面存取控制，寫入時 BFF 會再用 access token 比對一次——如果之後要開放「管理員協助編輯」之類的需求，現有機制完全不支援，需要另外設計，不是加個 UI 判斷就好。
  - **Reviewer 該做的事**：diff 若在 profile edit 流程新增「代理編輯」或「檢視他人草稿」之類的功能，確認有沒有繞過或修改 `useProfileAuth` 的比對邏輯；若沒有動到這個 hook，這類需求大概率無法成立。

---

## Mentor Profile 資料一致性

- **Mentor 顯示用的 `job_title` / `company` 在後端是獨立欄位，但前端只能從 `work_experiences` 裡標記 `is_primary` 的那一筆鏡射寫入（沒有標記就取第一筆）。** 見 `src/lib/profile/experienceCodec.ts` 的 `encode`。
  - **因此**：任何想「單獨修改 mentor 職稱/公司」的需求，正確做法是改 `work_experiences` 裡對應項目的 `is_primary` 或內容，而不是新增一個可以直接寫 `job_title`/`company` 的欄位或 API——那樣會跟 experiences 資料脫鉤，兩處顯示不一致。
  - **Reviewer 該做的事**：diff 若新增可以繞過 `work_experiences` 直接寫 `job_title`/`company` 的路徑，視為 Misplaced Implementation，應指向 `JobExperienceSection` 的 `is_primary` 機制。

---

## Mentor 搜尋 / 篩選 API 契約

- **`/v1/mentors` 的查詢參數（`MentorRequest`）必須是 snake_case，跟後端 query param 完全一致；camelCase 的 key 會被後端悄悄忽略，不會報錯。** 型別見 `src/types/mentor.ts` 的 `MentorRequest`。
  - **因此**：新增篩選條件時如果 key 命名錯誤，不會在前端看到任何錯誤或警告——篩選會安靜地失效，使用者只會覺得「篩選沒作用」，很難第一時間定位到是 key 命名問題。
  - **Reviewer 該做的事**：diff 若在 `MentorRequest` 新增欄位，確認命名是 snake_case 且與後端 query param 名稱完全一致；不能只看型別檢查通過就認定沒問題，因為 TypeScript 不會擋下命名錯誤的字串 key。

- **導師列表用不透明的 `cursor` 分頁，而且 cursor 綁定當下的搜尋、篩選與排序條件。** 排序只有 `recent`（預設，最近更新在前）與 `popularity`。
  - **Reviewer 該做的事**：搜尋、篩選或排序一變，就要從第一頁重新載入；diff 若沿用舊 cursor，或自行用 `updated_at` 組 cursor，視為 Business Rule Violation。
