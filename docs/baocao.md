# Báo cáo tính năng hiện tại — MusicLab

**Dự án:** MusicLab — Web-DAW trên trình duyệt  
**Phạm vi:** Những gì đang có trong mã nguồn nhánh `deploy` (giao diện, quyền từng actor, luồng dùng).  
**Không phải** bản kế hoạch tuần (`kế hoạch báo cáo.md`) hay báo cáo tiến độ tuần 1–2 (`báo cáo.md`).

Giao diện chung: có **hai theme sáng/tối** (mặc định tối, đổi bằng nút trên header, menu avatar hoặc trang chủ, nhớ theo trình duyệt). Màu lấy từ logo — navy `#101622` và accent cyan/teal; font Plus Jakarta Sans. Editor luôn dùng theme tối. Nút dạng pill, thẻ bo tròn, bóng mềm; toast góc dưới phải theo theme.

Hệ thống chạy hai chế độ:

| Chế độ | Khi nào | Dữ liệu |
|--------|---------|---------|
| **Offline** | Không đặt `VITE_API_URL` và không bật `VITE_USE_API` | IndexedDB trên máy (`projects`, `assets`, `users`, …) |
| **API** | Có `VITE_API_URL` hoặc `VITE_USE_API=true` | PostgreSQL + file trên đĩa server; JWT trong `localStorage` (`musiclab.token`, 7 ngày) |

Tài khoản demo (API, sau `db:seed`): `creator@musiclab.com` và `admin@musiclab.com`, mật khẩu `demo1234`. Offline: nút demo trên trang Login lấy user seed local, không kiểm tra mật khẩu.

---

## 1. Ba actor và quyền vào trang

| Trang | Route | Guest | Creator | Admin |
|-------|-------|:-----:|:-------:|:-----:|
| Landing | `/` | Xem | Xem | Xem |
| Đăng ký | `/signup` | Vào | Bị đẩy về `/dashboard` | Bị đẩy về `/admin` |
| Đăng nhập | `/login` | Vào | Bị đẩy về `/dashboard` | Bị đẩy về `/admin` |
| Dashboard Creator | `/dashboard` | Về `/login` | Dùng | Vào được nếu gõ URL (login thì vào Admin) |
| Thư viện | `/library` | Về `/login` | Dùng | Vào được nếu gõ URL |
| Studio Editor | `/editor`, `/editor/:projectId` | Về `/login` | Dùng | Vào được nếu gõ URL |
| Hồ sơ | `/profile` | Về `/login` | Dùng | Dùng (sidebar Admin) |
| Admin | `/admin` | Về `/login` | Bị đẩy về `/dashboard` | Dùng |

Đăng nhập xong: Creator → `/dashboard`, Admin → `/admin`. Đăng xuất xóa JWT và session, về trạng thái Guest.

Ngoài ba role trên, trong một dự án còn vai trò cộng tác (chỉ API):

| Vai trò dự án | Sửa timeline / mixer | Mời / xóa member | Đổi Public/Private, xóa dự án |
|---------------|:--------------------:|:----------------:|:-----------------------------:|
| **Owner** | Có | Có | Có |
| **Editor** | Có | Không | Không |
| **Viewer** | Không (thanh vàng “View-only”) | Không | Không |

---

## 2. Guest

Guest là người chưa đăng nhập. Chỉ dùng được trang công khai.

### 2.1. Landing (`/`)

- Thanh trên: logo MusicLab, **Log In**, **Sign Up**.
- Khối hero: tiêu đề, mô tả ngắn, nút **Get Started** (sang đăng ký) và **Explore Demo** (sang đăng nhập).
- Có tiếng Anh và tiếng Việt theo ngôn ngữ đã lưu trên máy (chưa gắn tài khoản).

### 2.2. Đăng nhập (`/login`)

- Form: email hoặc username, mật khẩu.
- Link **Forgot password** chỉ trỏ `#` — chưa có luồng đặt lại mật khẩu.
- Nút **Log in as Creator** và **Log in as Admin**.
- Lỗi hiện ngay trên form (sai mật khẩu, tài khoản bị ban, không tìm thấy).
- Trang này đã i18n EN/VI.

### 2.3. Đăng ký (`/signup`)

- Form: email, username, password. Tài khoản mới luôn là **Creator**.
- API: mật khẩu hash bcrypt, trả JWT. Email trùng → lỗi 409.
- Giao diện đã i18n EN/VI (nhãn, thông báo lỗi nhập liệu, toast chào mừng); lỗi trả về từ server được hiển thị nguyên văn.

Guest không thấy Library, Editor, Dashboard, Admin.

---

## 3. Creator

Sidebar (mọi trang Creator): **Home**, **Library**, **My Projects**, **Settings**, avatar → Profile, **Log Out**. Logo MusicLab. Nhãn sidebar và Settings đổi EN/VI.

### 3.1. Home — `/dashboard?tab=home`

- Lời chào theo username.
- **Recent Projects:** tối đa 3 dự án, thẻ màu cover, thời điểm sửa, bấm vào mở Editor. Trống thì nút tạo dự án đầu tiên.
- **Explore Trending Tracks:** ba bài cố định (Midnight Dreams, Electric Soul, Urban Jungle). Nút play và số lượt nghe là dữ liệu giả, không phát nhạc. Mục này có nhãn **Dữ liệu mẫu / Sample data**.
- Góc phải: chuông thông báo và nút **+** tạo dự án. Chế độ API: thông báo thật (cảnh báo từ admin, dự án bị gỡ/khôi phục, tài khoản bị khóa 7 ngày, lời mời cộng tác), chấm đỏ khi chưa đọc, tự tải lại mỗi 60 giây, “Mark all read”, bấm vào thông báo để mở dự án liên quan. Chế độ offline: danh sách mẫu có nhãn **Dữ liệu mẫu**.

### 3.2. My Projects — `/dashboard?tab=projects`

- Bảng: tên, Public/Private, lần sửa cuối.
- **New Project** tạo dự án (privacy lấy từ Settings) rồi mở Editor.
- Sửa: mở `/editor/:id`.
- Xóa: hộp xác nhận, chỉ owner xóa được trên API.

### 3.3. Creator Settings — `/dashboard?tab=settings`

Lưu bằng **Save Changes**. Ngôn ngữ lưu theo tài khoản (`profile_meta.locale` khi có API, và `localStorage` theo user). Các mục còn lại (snap grid, auto-scroll, HQ waveform, privacy mặc định, và các tùy chọn Admin) cũng lưu **theo từng tài khoản**: khi có API ghi vào `profile_meta.settings` trên server (đăng nhập máy khác vẫn giữ), còn offline lưu ở `localStorage` key `musiclab.settings.<userId>`. Cài đặt cũ dùng chung toàn máy được chuyển cho tài khoản đầu tiên mở Settings rồi xóa.

| Mục trên UI | Có tác dụng thật |
|-------------|------------------|
| Interface Language EN/VI | Có — Landing, Login, sidebar, Settings, Profile, một phần Library |
| Email Notifications | Công tắc bị khóa, nhãn “Chưa khả dụng / Not available yet” (chưa có SMTP) |
| Default privacy Public/Private | Có khi bấm tạo dự án từ Dashboard |
| Snap to grid | Có khi kéo clip trong Editor |
| Auto-scroll playhead | Có khi đang phát |
| High-quality Preview | Có — waveform clip dày hơn (tối đa 512 peak, thường 256) |

Link **Open Profile** sang `/profile`.

### 3.4. Library — `/library`

- Tiêu đề **My Audio Assets**, thanh quota **500 MB**.
- **Upload:** `.wav`, `.mp3`, `.flac`, `.ogg`, `.m4a` (và `audio/*`). API giới hạn 50 MB/file; vượt quota trả 413 và xóa file tạm. Offline cũng chặn quota. Duration được đo khi upload (API dùng `audio-decode`).
- Mỗi file: nghe thử, xóa (API xóa cả file trên đĩa).
- Ô tìm kiếm lọc file đã upload và sample có sẵn.
- **Sample library:** kick, snare, hat, clap, bass, synth, loop… sinh bằng code (`synth.ts`), không phải file nhị phân. Nghe thử được. Kéo vào timeline thì làm trong Editor, không kéo từ trang Library.

### 3.5. Hồ sơ — `/profile`

Sidebar giống Dashboard. i18n EN/VI.

- Xem username, email, bio, nhãn Inspired by / Talents / Genres.
- **Edit Profile** rồi Save: `PATCH /api/auth/me` (API) hoặc IndexedDB (offline).
- Avatar và cover: chọn ảnh, lưu base64 trong `profile_meta` (chưa đưa lên object storage). Avatar hiện ở header các trang sau khi lưu.

### 3.6. Studio Editor — `/editor/:projectId`

Giao diện kiểu DAW, toàn màn hình, đã i18n EN/VI (menu, transport, LCD, Browser, Mixer/Effects/MIDI, modal, toast, panel cộng tác). Tên track, sample và clip do người dùng đặt nên không dịch. Vào không có `projectId` thì tạo “Untitled Project”.

**Thanh menu**

| Menu | Việc làm được |
|------|----------------|
| File | New Project, Back to Projects, Save (Ctrl+S), Export Audio |
| Edit | Xóa clip (Del), Select (V), Cut (C), Join clip liền kề (J) |
| View | Ẩn/hiện Browser, chuyển tab Mixer |
| Track | Thêm Audio / MIDI (synth) / Drum, xóa track đang chọn |
| Help | Liệt kê phím tắt, About |

**Thanh trên cùng:** panel cộng tác (chỉ API), metronome, settings dự án, nút Save (đổi “Save*” khi chưa lưu), Export, Publish.

**Transport:** về đầu, Play/Pause (Space), Stop, **Record** (nút tròn đỏ hoặc phím R), nhảy cuối, Loop. LCD hiện vị trí / BPM. Đổi tên dự án ngay trên header, blur thì lưu.

**Cột track (trái):** nút **+ Add Track** mở menu chọn loại. Giọng nói/Âm thanh, Nhạc cụ ảo và Máy đánh trống tạo track thật rồi mở khung dưới (Effects hoặc Piano Roll). Mẫu, Đàn guitar và Bass hiện trong menu với nhãn "Chưa có", không bấm được. Mỗi track có tên, icon theo loại, Mute (M), Solo (S), Arm (R — chỉ track audio, một track tại một thời điểm; dùng để ghi âm, xem bên dưới), slider volume, chữ pan L/C/R, xóa track.

**Ghi âm từ micro:** bấm **R** trên một track audio (sáng đỏ), đặt playhead, rồi bấm nút Record (hoặc phím R). Trình duyệt hỏi quyền micro; nhạc nền phát cùng lúc, playhead chạy, nút R bị khóa và Seek bị bỏ qua cho đến khi dừng. Bấm Record/Stop/Space để dừng: bản thu được mã hóa WAV, lưu vào Library (hiện ở “My Uploads”, tính vào quota 500 MB) và đặt thành clip đúng vị trí bắt đầu thu. Undo xóa clip được. Rời editor giữa chừng thì bản thu bị hủy và micro được tắt. Lỗi (chưa Arm, chặn micro, không có micro, hết quota, chỉ có quyền xem) báo bằng toast EN/VI. Lưu ý: dùng tai nghe để micro không thu lại tiếng nhạc nền, và chưa bù độ trễ của micro.

**Timeline:** thước 32 bar, lưới 1/4, 1/8, 1/16 hoặc Off, zoom `pxPerBeat` 16–64. Kéo sample hoặc asset từ Browser vào lane. Kéo clip để dời, kéo mép để trim. Cut tool: click lên clip để cắt. Waveform SVG từ peak buffer; clip MIDI vẽ thanh trang trí. Playhead chạy theo AudioContext. Double-click lane drum/synth để thêm MIDI clip 4 nhịp và mở tab MIDI.

**Browser (phải):** tìm và nghe asset của user + sample có sẵn, kéo thả vào track.

**Panel dưới — 3 tab**

- **Mixer:** fader từng track và Master, pan, VU meter (RMS từ analyser), bật EQ / Reverb / Delay trên strip.
- **Effects:** EQ peaking +4 dB ở 1.2 kHz (bật/tắt), Reverb wet 0–100% (impulse noise dùng chung), Delay wet 0–100% (delay ~0.375 s, feedback ~0.42).
- **MIDI / Piano Roll** (khi chọn clip MIDI): double-click thêm nốt, kéo nốt, kéo mép đổi độ dài, thanh velocity 1–127, chuột phải xóa nốt. Import/Export `.mid` (`@tonejs/midi`, một track). Quantize 1/4–1/32.

**Âm thanh khi phát:** Web Audio API. Audio clip phát buffer (sample hoặc file upload). Nốt MIDI phát oscillator triangle theo velocity. Mute/solo áp ngay, không cần phát lại. Metronome click, phách mạnh theo time signature.

**Lưu:** Ctrl+S hoặc File → Save. API ghi `state` JSONB và tăng `version`. Undo/Redo tối đa 30 bước (Ctrl+Z / Ctrl+Y).

**Export**

- **Local:** mix trong trình duyệt (`OfflineAudioContext`) ra WAV, có EQ, reverb, delay.
- **Server** (chỉ API): lưu dự án, xếp job, poll tiến độ, tải WAV. Có Redis thì BullMQ; không có thì render ngay trên API. Bản render server trộn volume, pan, mute/solo, sample và MIDI, và áp EQ (+4 dB @ 1.2 kHz), reverb, delay giống bản local (`backend/src/audio/fx.ts`); khi có delay, file dài thêm 1.8 s cho phần đuôi. Nếu file render đã bị xóa khỏi disk (Render free tier), tải về trả 410 và báo “xuất lại”.

**Publish:** nếu đang Private thì đảo thành Public, rồi lưu. Toast “Published to your public feed” — không có trang feed công khai thật.

**Settings trong Editor:** BPM (40–300), time signature, master volume.

### 3.7. Cộng tác (chỉ khi chạy API)

Nút số người trên header Editor. Owner nhập **email** (không nhận username) và chọn Editor hoặc Viewer.

- Danh sách member, đổi role, xóa member (owner).
- WebSocket `/ws`: đồng bộ `project_state`, presence, con trỏ vàng + tên trên timeline.
- Sửa local gửi patch sau 400 ms. Version cũ bị từ chối. Hai người sửa cùng lúc: bên sau ghi đè (không có OT/CRDT).
- Viewer nghe và xem, không sửa; phím tắt chỉnh sửa bị chặn.

Offline: panel cộng tác không hiện.

---

## 4. Admin

Sidebar: **Overview**, **User Management**, **Reported Content**, **System Logs**, **Settings**, Profile, Log Out. Tất cả tab (Overview, Users, Reports, Logs, Settings) đã EN/VI. Nội dung từng dòng System Logs và tiêu đề cột CSV giữ tiếng Anh vì là dữ liệu audit.

### 4.1. Overview — `/admin`

- Ba số: tổng user, số dự án, số tài khoản Banned (API đếm thật; offline đếm IndexedDB).
- **Auto-refresh Dashboard** bật (mặc định) thì Overview tải lại số liệu và log mỗi 60 giây; tắt thì chỉ tải một lần.

### 4.2. User Management — `/admin?tab=users`

- Bảng user, ô tìm.
- Ban / mở khóa Creator. Không ban được tài khoản admin. Tài khoản đang bị khóa 7 ngày hiện huy hiệu **Suspended until <ngày>** và nút **Lift** để gỡ khóa sớm.
- Tài khoản bị Banned/Suspended bị chặn ngay cả khi token còn hạn (server kiểm tra DB mỗi request): người dùng bị đưa về trang đăng nhập kèm thông báo, đăng nhập lại hiện ngày hết khóa.
- API ghi `admin_logs` với **username admin thật** (tra DB theo id trong JWT). Offline ghi username của người đang đăng nhập.
- Nút **Export Users** tải file CSV (UTF-8, mở được trong Excel) gồm Username, Email, Role, Status của danh sách đang hiển thị (theo ô tìm).
- **Compact Tables** bật thì các dòng bảng user và log được thu gọn.

### 4.3. Reported Content — `/admin?tab=reports`

- Ba tab: **Content Reports**, **Account Reports** và **Taken Down** (chỉ có ở chế độ API). Chỉ hiện báo cáo còn `open`; mỗi báo cáo ghi rõ người bị báo cáo và người báo cáo (`@reporter`).
- **Creator gửi báo cáo** qua hai đường: Editor → Help → “Report this project…” (người không phải chủ dự án), hoặc panel Collaborators → “Report” cạnh từng thành viên. Server chặn: tự báo cáo, báo cáo admin, báo cáo trùng khi báo cáo cũ còn mở (409).
- **Take action (API, thật):**
  - Báo cáo nội dung: *Take down project* (dự án chuyển Private, không Publish được, chủ dự án thấy banner đỏ trong Editor và huy hiệu “Taken down” ở My Projects, nhận thông báo; không xóa dữ liệu) hoặc *Issue warning* (gửi thông báo cảnh báo).
  - Báo cáo tài khoản: *Ban account* (đổi thành Banned, đóng socket đang mở) hoặc *Suspend 7 days* (khóa đúng 7 ngày, có thông báo).
  - Báo cáo chuyển sang `actioned` (không bị xóa), hành động được ghi vào System Logs với tên admin thật.
- **Taken Down:** danh sách dự án đang bị gỡ, nút **Restore** khôi phục quyền Publish (dự án vẫn Private, chủ nhận thông báo).
- **Dismiss:** báo cáo chuyển `dismissed`, biến khỏi danh sách.
- Báo cáo mẫu khi seed được gắn với dự án demo `Summer Vibes`. Chế độ offline giữ hành vi cũ: chỉ ghi một dòng log và xóa báo cáo.

### 4.4. System Logs — `/admin?tab=logs`

- Tối đa 100 log mới nhất, giờ dạng `HH:MI AM`. Khi bật **Enhanced audit trail**, mỗi dòng hiện đủ ngày và giờ.
- **Filter:** mở thanh lọc gồm ô tìm (theo hành động hoặc admin), danh sách chọn admin, nút Xóa lọc và bộ đếm `đang hiển thị/tổng`.
- **Download Logs:** tải CSV (Time, Admin, Action) đúng với danh sách đang lọc.

### 4.5. Admin Settings — `/admin?tab=settings`

| Mục trên UI | Thực tế |
|-------------|---------|
| Ngôn ngữ EN/VI | Có, lưu theo tài khoản |
| Admin Alerts | Công tắc bị khóa, nhãn “Chưa khả dụng” (chưa có SMTP) |
| Compact Tables | Có — bảng user và log gọn hơn |
| Auto-refresh Dashboard | Có — Overview tải lại mỗi 60 giây |
| Enhanced audit trail | Có — log hiện đủ ngày giờ (cả file CSV dùng mốc ISO nếu có) |

---

## 5. Giao diện dùng chung

- **SidebarLayout:** logo, menu theo role (mục đang chọn tô nền accent nhạt), header giữa là tên trang, nút đổi theme, avatar. Menu avatar hiện tên + email, Profile, đổi giao diện sáng/tối, Log Out.
- **Theme sáng/tối:** token màu ngữ nghĩa trong `styles/theme.css`; trạng thái ở `store/themeStore.ts`.
- **Home Creator:** lời chào, thẻ “Tiếp tục từ chỗ bạn dừng” mở dự án sửa gần nhất, 3 dự án gần đây, Trending (dữ liệu mẫu).
- **My Projects:** ô tìm kiếm theo tên và chuyển sắp xếp “Sửa gần nhất / Tên”.
- **Route guard:** `RequireAuth`, `RequireRole`, `RedirectIfAuthed`.
- **i18n** (`lib/i18n.ts`): EN/VI cho Landing, Login, Sign Up, nav, Home, My Projects, Library, Editor, Admin, Settings, Profile. Hàm `tf()` thay `{biến}`, `timeAgo(iso, locale)` cho thời gian tương đối.
- **Loading:** logo + “Loading MusicLab…” khi chưa khôi phục session.
- **Favicon và logo:** `frontend/public/logo-musiclab.png`.

---

## 6. Những gì nhìn thấy trên UI nhưng chưa làm

| Hạng mục | Trạng thái |
|----------|------------|
| Quên mật khẩu | Link chết (`#`) |
| Thông báo chuông (offline) | Danh sách mẫu (có nhãn Dữ liệu mẫu); chế độ API đã dùng thông báo thật |
| Trending tracks trên Home | Danh sách giả (có nhãn Dữ liệu mẫu), nút play không phát |
| Mời cộng tác bằng username | API chỉ nhận email |
| Humanize MIDI, export SMF nhiều track | Chưa có |
| Compressor / limiter từng track | Chỉ có limiter nhẹ trên master khi render server |
| Xung đột cộng tác OT/CRDT | Last-write theo version |
| Email thông báo, cảnh báo admin | Công tắc bị khóa “Chưa khả dụng” |
| Feed sau Publish | Chỉ đổi Public và toast |
| Kiểm duyệt từ report (offline) | Chỉ ghi log; chế độ API đã gỡ dự án, ban và khóa 7 ngày thật |
| 2FA, rate limit, Helmet, S3, HTTPS template | Chưa có trong app |
| Kiểm thử E2E trên trình duyệt | Chưa có (chỉ có unit + integration API, xem mục 8) |

---

## 7. Tóm tắt theo người dùng

**Guest** xem Landing, đăng ký Creator, đăng nhập (kể cả demo). Không vào studio.

**Creator** quản lý dự án, upload và nghe thư viện (quota 500 MB), làm nhạc trên timeline đa track (cắt, ghép, kéo, MIDI, mixer EQ/reverb/delay), xuất WAV trên máy hoặc trên server, sửa hồ sơ, đổi ngôn ngữ. Khi có API thì mời người khác bằng email và thấy con trỏ đồng đội.

**Admin** xem thống kê (tự làm mới), khóa/mở Creator, xuất danh sách user, lọc và tải log CSV, xử lý báo cáo thật (gỡ dự án và khôi phục, cảnh báo, ban, khóa 7 ngày, bỏ qua). Email thông báo vẫn chưa có (công tắc bị khóa).


---

## 8. Kiểm thử tự động

Chạy bằng `npm test` trong `backend/` và `frontend/` (CI chạy cả hai trước khi build). Dùng Vitest.

| Phía | Số test | Nội dung |
|------|---------|----------|
| **Backend** (19) | Integration trên Express thật + PostgreSQL in-memory (`@electric-sql/pglite`, không cần cài Postgres/Redis) | Đăng ký/đăng nhập, JWT, cài đặt theo tài khoản (merge, validate, cô lập); quyền dự án (owner/editor/viewer/người lạ), mời cộng tác; luồng kiểm duyệt: luật report, gỡ dự án + chặn Publish + khôi phục, cảnh báo, ban/khóa 7 ngày làm JWT cũ mất hiệu lực ngay, bỏ qua report, quyền admin, thông báo |
| **Frontend** (31) | Unit test logic thuần | `splitClip` / `joinClip` (kể cả undo), `quantizeNotes` / `snapToGrid`, `waveformBucketCount` / `midiClipBarCount`, `timeAgo` EN/VI, cài đặt theo tài khoản (`session.ts`), EN/VI đủ khóa và trùng placeholder |

Khi viết test đã phát hiện và sửa một lỗi thật: Quantize có thể đẩy nốt sát cuối clip ra ngoài clip.
