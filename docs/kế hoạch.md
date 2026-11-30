# MusicLab — Kế hoạch & Trạng thái xây dựng

> **Mục đích file này:** Tổng hợp nghiệp vụ, lộ trình, tính năng và **trạng thái hoàn thành** để không phải đọc lại toàn bộ codebase mỗi lần làm việc.  
> **Cập nhật lần cuối:** 2026-12-01 (nhánh `feature/backlog` — mục 6.2 thêm menu + Add Track theo ảnh BandLab; khung dưới Nguồn/Hiệu ứng/MIDI; trước đó editor theo vibe BandLab, theme mặc định tối; 2026-11-30 làm mới toàn bộ UI/UX (hệ thống token, giao diện sáng/tối, Home/Projects mới); thêm mục 6.1 roadmap Editor chi tiết; Ghi âm micro cho nút Arm (R); Nhóm 5: unit/integration test + CI chạy test; Nhóm 2: i18n Sign Up/Editor/Admin/Home/Projects; Nhóm 3: cài đặt theo tài khoản; Nhóm 1b: kiểm duyệt thật — báo cáo, gỡ dự án, khóa 7 ngày, ban, thông báo chuông; trước đó 1a: log/export admin thật, server render có EQ/Reverb/Delay)  
> **Tài liệu liên quan:** [`web MusicLab.md`](web%20MusicLab.md) · [`mô tả sơ bộ.md`](mô%20tả%20sơ%20bộ.md) · [`../README.md`](../README.md)

---

## 1. Tổng quan dự án

| Hạng mục | Nội dung |
|----------|----------|
| **Tên** | MusicLab — Web-DAW (Digital Audio Workstation) trên trình duyệt |
| **Mục tiêu** | Studio âm nhạc thu nhỏ: upload sample, sắp xếp timeline, mixer, cộng tác online |
| **Actor** | Guest · Creator · Admin |
| **Repo** | `frontend/` (React SPA) + `backend/` (Express API) + `nginx/` + `deploy/` |

### Ký hiệu trạng thái

| Ký hiệu | Ý nghĩa |
|---------|---------|
| ✅ | Hoàn thành — dùng được trong demo/production cơ bản |
| ⚠️ | Một phần — có nhưng còn thiếu hoặc chỉ hoạt động ở một chế độ |
| ❌ | Chưa làm / chưa có kế hoạch triển khai cụ thể |

---

## 2. Lộ trình phát triển (Phase)

| Phase | Phạm vi | Trạng thái | Ghi chú |
|-------|---------|------------|---------|
| **Phase 1** | Frontend SPA + Web Audio + IndexedDB (offline) | ✅ | Chạy `frontend` không cần backend |
| **Phase 2** | Backend Express + PostgreSQL + JWT + dual-mode API | ✅ | `VITE_API_URL` hoặc `VITE_USE_API` |
| **Phase 3** | Redis/BullMQ render, WebSocket collab, Piano Roll/MIDI, polish Editor | ⚠️ ~87% | Còn humanize, SMF Type 1, conflict OT |
| **Phase 4** | Production hardening (S3, HTTPS, tests đầy đủ) | ❌ | Xem mục 6 |

---

## 3. Kiến trúc & Stack (thực tế vs đặc tả)

| Thành phần | Đặc tả ban đầu | Thực tế triển khai | Trạng thái |
|------------|----------------|---------------------|------------|
| Frontend | React + Tailwind | React 18 + Vite 6 + Tailwind v4 + Zustand | ✅ |
| Audio Engine | Web Audio API + Wavesurfer.js + Tone.js | **Web Audio API thuần** + waveform SVG tùy chỉnh (`getClipPeaks`, `lib/waveform.ts`) | ⚠️ Không dùng Wavesurfer/Tone (đã gỡ khỏi `package.json`); timeline đủ dùng không cần Wavesurfer |
| Backend | Node.js + Express modular | Express + TypeScript, modules: auth/projects/assets/admin/render/collab | ✅ |
| Database | PostgreSQL + JSONB | `project_state`, `profile_meta`, assets, members, render_jobs | ✅ |
| Queue | Redis + BullMQ | BullMQ worker + fallback inline khi không có Redis | ✅ |
| Realtime | WebSocket | `/ws` — patch state, presence, cursor | ⚠️ |
| Deploy | Nginx | `docker-compose.prod.yml`, Vercel, Railway guide | ⚠️ Chưa có HTTPS Certbot template |
| CI | — | GitHub Actions: `npm test` + build frontend và backend | ✅ Có unit/integration test (chưa có E2E) |

---

## 4. Danh sách tính năng chi tiết

### 4.1. Trang công khai & Xác thực

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú / File |
|---|-----------|------------|-----------|----------------|
| 1 | Landing page giới thiệu | ✅ | Vào `/` — nút Log In / Sign Up | `LandingPage.tsx` — i18n EN/VI |
| 2 | Đăng ký tài khoản Creator | ✅ | `/signup` — email, username, password | API: `POST /api/auth/signup` |
| 3 | Đăng nhập email/username | ✅ | `/login` — hoặc nút demo Creator/Admin | API: `POST /api/auth/login` |
| 4 | Đăng xuất | ✅ | Sidebar → **Log Out** hoặc menu avatar | Xóa JWT localStorage |
| 5 | Demo offline (IndexedDB) | ✅ | Login không cần backend — seed tự động | `authService.loginAs()` |
| 6 | Quên mật khẩu | ❌ | Link hiển thị nhưng chưa có flow | UI placeholder trên `/login` |
| 7 | i18n Landing + Login | ✅ | Settings → Ngôn ngữ EN/VI | `lib/i18n.ts` |
| 8 | i18n Sign Up | ✅ | `/signup` — EN/VI theo ngôn ngữ đang chọn | `SignUpPage.tsx` dùng `t()`/`tf()`; lỗi từ server hiển thị nguyên văn |
| 9 | **Ngôn ngữ theo tài khoản** | ✅ | Settings → Interface Language | Lưu `localStorage` theo `userId` + `profile_meta.locale` (API) |

**Tài khoản demo (API mode):**

| Role | Email | Password |
|------|-------|----------|
| Creator | `creator@musiclab.com` | `demo1234` |
| Admin | `admin@musiclab.com` | `demo1234` |

---

### 4.2. Dashboard Creator

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Sidebar: Home, Library, Projects, Settings | ✅ | `/dashboard` — tab qua URL `?tab=` | `dashboardNav.ts` |
| 2 | Tạo dự án mới | ✅ | Nút **Create Project** → mở Editor | `projectService.create()` |
| 3 | Danh sách dự án gần đây | ✅ | Tab **My Projects** | Xóa, đổi privacy |
| 4 | Cài đặt Creator | ✅ | Tab **Settings** — snap grid, auto-scroll, **HQ waveform**, ngôn ngữ | `SettingsPanel.tsx` — lưu qua **Save Changes** |
| 5 | Thông báo (chuông) | ✅ | Chế độ API: thông báo thật (cảnh báo, gỡ/khôi phục dự án, khóa tài khoản, lời mời cộng tác); poll 60s, "Mark all read", bấm để mở link | `NotificationBell.tsx`, `/api/notifications`. Offline vẫn là dữ liệu mẫu có nhãn |
| 6 | i18n sidebar + settings + Home/Projects | ✅ | EN/VI trong Settings, nav, Home, My Projects (cả "x phút trước" qua `timeAgo(iso, locale)`) | Trạng thái Public/Private hiển thị theo ngôn ngữ |
| 7 | **Cài đặt theo tài khoản** | ✅ | Snap grid, auto-scroll, HQ waveform, privacy mặc định, tùy chọn Admin | API: `profile_meta.settings` (PATCH `/api/auth/me` merge, không ghi đè); offline: `musiclab.settings.<userId>`; key cũ chuyển cho user đầu tiên. `toPublicUser` đã trả `locale` và `settings` |

---

### 4.3. Thư viện (Library)

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Upload audio (.wav, .mp3, …) | ✅ | `/library` → **Upload Audio** | Multer backend, IndexedDB offline |
| 2 | Nghe thử (preview) | ✅ | Nút Play trên từng file | `AudioEngine.previewAsset()` |
| 3 | Xóa asset | ✅ | Nút Trash | API xóa cả file trên disk |
| 4 | Sample library tích hợp | ✅ | Kéo sample từ panel Editor hoặc xem trong Library | `audio/synth.ts` |
| 5 | Hiển thị quota 500 MB | ✅ | Thanh progress trên Library | |
| 6 | Enforce quota khi upload | ✅ | API trả 413 nếu vượt; offline cũng chặn | `assets/routes.ts` |
| 7 | Tính duration khi upload (API) | ✅ | Tự decode bằng `audio-decode` | |
| 8 | i18n Library | ⚠️ | Một số nhãn đã i18n | Chưa phủ hết UI |
| 9 | Báo **file mất** (API) | ✅ | Nhãn "File missing" cạnh asset; nghe/tải báo "Hãy tải lên lại" | `GET /assets` trả `missing`; download 410 `file_missing` — do disk ephemeral trên Render |

---

### 4.4. Studio Editor — Timeline & Clip

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Multi-track timeline | ✅ | `/editor/:projectId` | Drum / Synth / Audio track |
| 2 | Kéo thả sample/asset vào lane | ✅ | Kéo từ Browser panel → thả lên track | |
| 3 | Di chuyển clip | ✅ | Tool Select (V) — kéo clip | Snap theo grid nếu bật trong Settings |
| 4 | Resize clip (trim) | ✅ | Kéo mép trái/phải clip | |
| 5 | **Split clip (cắt)** | ✅ | Tool Cut (C) → click lên clip tại vị trí cắt | `editorStore.splitClip()` |
| 6 | **Join clip (ghép)** | ✅ | Chọn clip liền kề → phím **J** hoặc Edit → Join Adjacent Clips | Cùng asset/sample hoặc cùng MIDI |
| 7 | Xóa clip | ✅ | Chọn clip → **Del** hoặc Edit → Delete | |
| 8 | Waveform hiển thị clip | ✅ | Peak SVG từ `AudioEngine.getClipPeaks()` | `ClipContent` trong `MusicEditor.tsx` — không dùng Wavesurfer.js |
| 9 | **High-quality Preview (waveform)** | ✅ | Settings → **High-quality Preview** → **Save** → mở lại Editor | HQ: ~1 peak/px (max 512); thường: ~1 peak/2px (max 256). `lib/waveform.ts` |
| 10 | Zoom timeline | ✅ | Slider Zoom trên ruler | `pxPerBeat` 16–64 — zoom cũng tăng độ chi tiết waveform |
| 11 | Undo / Redo | ✅ | **Ctrl+Z** / **Ctrl+Y** | Stack tối đa 30 |
| 12 | Play / Pause / Stop | ✅ | **Space** hoặc nút transport | |
| 13 | Loop vùng phát | ✅ | Nút Loop trên transport | |
| 14 | Metronome | ✅ | Bật/tắt trên transport | |
| 15 | Auto-scroll playhead | ✅ | Bật trong Creator Settings | |
| 16 | Lưu dự án | ✅ | **Ctrl+S** hoặc File → Save | JSONB + version (API) |
| 17 | Đổi tên dự án | ✅ | Click tên trên header editor | |
| 18 | i18n giao diện Editor | ✅ | Menu, transport, LCD, Browser, Mixer/Effects/MIDI, modal Export/Publish/Settings, toast, panel Collab | Key `ed.*` và `collab.*` trong `lib/i18n.ts`; tên track/sample/clip do người dùng đặt nên giữ nguyên |
| 19 | **Ghi âm từ micro (Arm R + Record)** | ✅ | Bấm **R** trên track audio → nút tròn đỏ trên transport hoặc phím **R** → thu → bấm Record/Stop/Space để dừng | Vừa phát nhạc nền vừa thu, clip đặt đúng vị trí playhead; lưu thành WAV trong Library (offline + API). Chỉ track audio, một track Arm tại một thời điểm. Cần https/localhost + quyền micro; dùng tai nghe để tránh vọng tiếng. Chưa bù trễ (latency) micro. `audio/recorder.ts`, `editorStore.startRecording()` |

---

### 4.5. Studio Editor — MIDI & Piano Roll

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Thêm MIDI clip | ✅ | Track → Add MIDI / double-click lane | |
| 2 | Piano Roll — vẽ nốt | ✅ | Tab MIDI → double-click lưới | `PianoRoll.tsx` |
| 3 | Kéo / resize nốt | ✅ | Drag nốt; mép phải để đổi duration | |
| 4 | Xóa nốt | ✅ | Right-click trên nốt | |
| 5 | **Velocity lane** | ✅ | Kéo thanh dưới lưới nốt lên/xuống (1–127) | Màu nốt theo velocity |
| 6 | Import file .mid | ✅ | Tab MIDI → Import MIDI | `@tonejs/midi` |
| 7 | Export file .mid | ✅ | Tab MIDI → Export MIDI | |
| 8 | Quantize nốt | ✅ | Chọn grid 1/4 – 1/32 → Quantize | `audio/quantize.ts` |
| 9 | Humanize (ngẫu nhiên hóa timing/vel) | ❌ | — | Phase sau |
| 10 | SMF Type 1 multi-track export nâng cao | ❌ | — | Hiện export single track clip |

---

### 4.6. Mixer & FX Chain

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Volume per track + Master | ✅ | Tab Mixer — fader từng track | |
| 2 | Pan (L/R) | ✅ | Slider pan trên strip / FX panel | |
| 3 | Mute / Solo | ✅ | Nút M / S trên strip | |
| 4 | VU meter | ✅ | Thanh meter bên fader | `AudioEngine` analyser |
| 5 | **EQ** (peaking +4dB @ 1.2kHz) | ✅ | Nút EQ trên strip hoặc tab Effects | Toggle on/off |
| 6 | **Reverb** (wet 0–100%) | ✅ | Nút Reverb strip hoặc slider Effects | Shared convolver |
| 7 | **Delay** (wet 0–100%) | ✅ | Nút Delay strip (tím) hoặc slider Effects | Tape feedback ~dotted 8th |
| 8 | FX khi export WAV offline | ✅ | Reverb + Delay có trong `renderToWav()` | |
| 9 | FX khi **server render** | ✅ | EQ + Reverb + Delay giống bản local | `backend/src/audio/fx.ts` (biquad RBJ, FFT convolution, feedback delay); tail 2.5s (+1.8s nếu có delay) |
| 9 | Compressor / Limiter track | ❌ | — | Chỉ master limiter nhẹ |

---

### 4.7. Render & Export

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Export WAV local (trình duyệt) | ✅ | File → Export Audio | `AudioEngine.renderToWav()` |
| 2 | Server render (API mode) | ✅ | Export → Server Render | BullMQ queue |
| 3 | Worker riêng (Docker prod) | ✅ | Container `worker` trong `docker-compose.prod.yml` | `EMBEDDED_WORKER=false` |
| 4 | Render inline (không Redis) | ✅ | Tự chạy trên API server | Dev local OK |
| 5 | Download file render | ✅ | Poll job → tải WAV | `modules/render/`; file đã mất → 410 + thông báo "xuất lại" |

---

### 4.8. Cộng tác real-time (API mode)

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Mời member qua **email** | ✅ | Panel Collab trong Editor → nhập email + role | `POST /api/collab/.../invite` |
| 2 | Mời qua **username** | ❌ | Đặc tả có nhưng chưa implement | |
| 3 | Phân quyền Viewer / Editor | ✅ | Viewer = read-only editor | `collabStore.readOnly` |
| 4 | Đồng bộ `project_state` qua WS | ✅ | Tự patch khi chỉnh sửa | Version check đơn giản |
| 5 | Presence (ai đang online) | ✅ | Panel Collab hiển thị members | |
| 6 | Remote cursor trên timeline | ✅ | Vạch vàng + tên user | `collabStore.remoteCursors` |
| 7 | Conflict resolution (OT/CRDT) | ❌ | Last-write-wins | Có thể ghi đè nếu cùng sửa |

---

### 4.9. Hồ sơ & Tài khoản (Profile)

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Sidebar giống Dashboard | ✅ | `/profile` — Creator hoặc Admin sidebar | `dashboardNav.ts` |
| 2 | Sửa username, email, bio | ✅ | **Edit Profile** → Save | `PATCH /api/auth/me` |
| 3 | Nhãn Inspired by / Talents / Genres | ✅ | Chỉ sửa khi bật Edit | Lưu `profile_meta` JSONB (API) |
| 4 | Upload avatar & cover | ✅ | Edit → nút camera / hover avatar | Base64 trong `profile_meta` — ⚠️ chưa scale production |
| 5 | Sync profile lên server | ✅ | API mode — Save gửi `profileMeta` | Offline: localStorage |
| 6 | Avatar hiển thị header | ✅ | Sau khi lưu — góc phải mọi trang | `profileImagesStore` |
| 7 | i18n profile đầy đủ | ✅ | EN/VI | `lib/i18n.ts` |

---

### 4.10. Admin Dashboard

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú |
|---|-----------|------------|-----------|---------|
| 1 | Overview thống kê | ✅ | `/admin` — users, projects, banned | |
| 2 | Quản lý user (ban/unban) | ✅ | Tab Users | |
| 3 | Báo cáo nội dung & tài khoản | ✅ | Tab Reported Content — chỉ hiện báo cáo `open`; Take Action: gỡ dự án (Private + không Publish được, có nút Restore ở tab Taken Down), cảnh báo, ban, khóa 7 ngày (nút Lift ở tab Users); Dismiss | API: thật, báo cáo không bị xóa (`status` open/actioned/dismissed), ghi `admin_logs`. Offline: chỉ ghi log như cũ |
| 3a | Gửi báo cáo (Creator) | ✅ | Editor → Help → "Report this project…" (người không phải owner) hoặc panel Collab → "Report" cạnh từng thành viên | `POST /api/reports`; chặn trùng (409), tự báo cáo, báo cáo admin |
| 3b | Chặn tài khoản bị khóa/ban | ✅ | JWT còn hạn vẫn bị 403; socket collab đang mở bị đóng (4005); login hiện ngày hết khóa | `requireAuth` đọc `status`/`suspended_until` từ DB mỗi request |
| 4 | System logs | ✅ | Tab Logs | |
| 5 | Admin Settings | ✅ | Tab Settings — i18n, alerts | |
| 6 | Sidebar thương hiệu **MusicLab** | ✅ | Logo ảnh + chữ MusicLab | Giống Creator (không còn chữ A đỏ) |
| 7 | i18n Admin UI | ✅ | Overview, Users, Reports, Taken Down, Logs, Settings đều EN/VI | Nội dung dòng System Logs và tiêu đề cột file CSV giữ tiếng Anh (dữ liệu audit) |
| 8 | Ghi audit admin thật | ✅ | Log ghi **username admin thật** (API: tra DB theo JWT; offline: user đang đăng nhập) | `adminName()` trong `admin/routes.ts` |
| 9 | Lọc System Logs | ✅ | Tab Logs → **Filter** (tìm chữ + chọn admin + Xóa lọc) | `SystemLogsView` |
| 10 | Tải System Logs (CSV) | ✅ | Tab Logs → **Download Logs** — xuất đúng danh sách đang lọc | `lib/csv.ts` (BOM UTF-8, chống formula injection) |
| 11 | Export Users (CSV) | ✅ | Tab Users → **Export Users** — theo ô tìm kiếm | |
| 12 | Compact Tables / Auto-refresh 60s / Enhanced audit trail | ✅ | Admin Settings → bật/tắt → **Save Changes** | Bảng gọn; Overview tự reload; log hiện đủ ngày giờ |
| 13 | Email Notifications / Admin Alerts | ⚠️ | Công tắc bị khóa, nhãn "Chưa khả dụng" | Chưa có SMTP — ngoài phạm vi hiện tại |

---

### 4.11. Hạ tầng, Deploy & DevOps

| # | Hạng mục | Trạng thái | Cách dùng | Ghi chú |
|---|----------|------------|-----------|---------|
| 1 | Docker Compose dev (Postgres + Redis) | ✅ | `docker compose up -d` | Root repo |
| 2 | Docker Compose production | ✅ | `docker-compose.prod.yml` + `.env.prod` | Full stack + nginx |
| 3 | Deploy Vercel + Railway | ✅ | Xem `deploy/QUICK_DEPLOY.md` | |
| 4 | Nginx reverse proxy | ✅ | `nginx/nginx.conf` — `/api`, `/ws`, SPA | |
| 5 | `.gitignore` | ✅ | Loại trừ `.env`, `node_modules`, `uploads/` | |
| 6 | GitHub Actions CI (test + build) | ✅ | `.github/workflows/ci.yml` | Chạy `npm test` rồi build, cả hai phía |
| 7 | HTTPS / Certbot template | ❌ | — | Phase 4 |
| 8 | Object storage S3/R2 | ❌ | Upload lưu local disk | Railway ephemeral warning trong docs |
| 9 | Unit / integration tests | ✅ | `cd backend && npm test` (19, PGlite in-memory) · `cd frontend && npm test` (31) | Auth, quyền dự án, kiểm duyệt; split/join, quantize, i18n, settings. Chưa có E2E trình duyệt |
| 10 | Rate limit / Helmet | ❌ | — | Bảo mật production |
| 11 | Git — commit & push repo | ✅ | Repo trên GitHub, nhánh `deploy` | Đang làm backlog trên nhánh `feature/backlog` (chưa push) |
| 12 | Cảnh báo disk ephemeral (Render free) | ✅ | `deploy/RENDER.md` — mục "Upload Library báo lỗi sau redeploy" | Upload lại file trước demo |

---

### 4.12. Nhận diện thương hiệu (Branding)

| # | Tính năng | Trạng thái | Cách dùng | Ghi chú / File |
|---|-----------|------------|-----------|----------------|
| 1 | Logo ảnh MusicLab | ✅ | Sidebar, Landing, Login, SignUp, Editor, loading | `frontend/public/logo-musiclab.png` |
| 2 | Component logo dùng chung | ✅ | `MusicLabLogo` / `MusicLabBrand` | `app/components/MusicLabLogo.tsx` |
| 3 | Favicon tab trình duyệt | ✅ | Tự động khi mở site | `index.html` → `/logo-musiclab.png` |
| 4 | Thay chữ A/M cũ | ✅ | Không còn ô vuông chữ A (admin) / M (creator) | Dùng ảnh logo thống nhất |
| 5 | **Hệ thống thiết kế mới (lấy cảm hứng BandLab)** | ✅ | Toàn bộ app | Token màu ngữ nghĩa `--ml-*` trong `styles/theme.css` (suy ra từ logo: navy + cyan→mint); font Plus Jakarta Sans + JetBrains Mono cho số; nút pill, thẻ bo 16px, viền hairline + bóng mềm; sidebar tinted pill. Không còn mã hex cứng trong trang (trừ lưới timeline editor) |
| 6 | **Giao diện sáng / tối** | ✅ | Nút mặt trăng/mặt trời trên header, menu avatar và trang chủ | `store/themeStore.ts`, `lib/theme.ts`, lưu `localStorage` (`musiclab.theme`), **mặc định tối**; script đầu `index.html` tránh nháy khi tải; toast theo theme. Editor dùng bảng màu charcoal riêng (`data-studio`) nhưng vẫn tối |
| 6b | **Editor theo vibe BandLab Studio** | ✅ | Mở một dự án | Transport tròn, nút Record đỏ, thời gian mono không khung LCD, clip bo nhẹ (6px) đúng màu track + waveform trắng, lưới lane mờ, mixer bo tròn. `MusicEditor.tsx`, `.studio-lane-grid` trong `theme.css` |
| 7 | Home: thẻ “Tiếp tục từ chỗ bạn dừng” | ✅ | Trang chủ Creator | Mở dự án sửa gần nhất |
| 8 | My Projects: tìm kiếm + sắp xếp | ✅ | Ô tìm và nút “Sửa gần nhất / Tên” | Lọc/sắp xếp phía client |

---

## 5. Chạy project nhanh (tham chiếu)

### Chỉ Frontend (offline)

```bash
cd frontend && npm install && npm run dev
# http://localhost:5173 — Log in as Creator/Admin
```

### Full-stack local

```bash
docker compose up -d                    # Postgres + Redis
cd backend && cp .env.example .env      # Sửa DATABASE_URL
npm install && npm run db:migrate && npm run db:seed && npm run dev

cd frontend && cp .env.example .env     # VITE_API_URL=http://localhost:4000
npm run dev
```

### Sau khi pull code mới (có thay đổi DB)

```bash
cd backend && npm run db:migrate
```

---

## 6. Kế hoạch tiếp theo (Backlog ưu tiên)

| Ưu tiên | Hạng mục | Trạng thái | Ghi chú |
|---------|----------|------------|---------|
| 🔴 Cao | HTTPS Certbot + nginx TLS | ❌ | Production VPS |
| 🔴 Cao | S3/R2 cho upload, render, avatar/cover | ❌ | Tránh mất file; thay base64 `profile_meta` |
| 🟡 Trung | Unit tests (auth, kiểm duyệt, quyền dự án, logic editor) | ✅ | Xong ở nhóm 5, chạy trong CI. Còn thiếu: test render server, WebSocket collab, E2E |
| 🟡 Trung | i18n toàn bộ Music Editor | ✅ | Xong ở nhóm 2 |
| 🟡 Trung | i18n Sign Up + Admin dashboard | ✅ | Xong ở nhóm 2 |
| 🟡 Trung | Cài đặt Creator/Admin **theo tài khoản** | ✅ | Xong ở nhóm 3 (`session.ts` theo user + `profile_meta.settings`) |
| 🟡 Trung | Mời collab bằng username | ❌ | API chỉ nhận email |
| 🟡 Trung | Humanize MIDI | ❌ | Piano Roll |
| 🟢 Thấp | SMF Type 1 multi-track export | ❌ | MIDI nâng cao |
| 🟢 Thấp | Quên mật khẩu / 2FA | ❌ | Auth nâng cao |
| 🟢 Thấp | Compressor / thêm FX | ❌ | Chuyển lên 🔴 Cao, xem **E6** ở mục 6.1 |
| 🔴 Cao | Roadmap Editor thu/sửa âm thanh (E1–E7, M1–M8, L1–L4) | ❌ | Đặc tả chi tiết ở mục **6.1** |
| 🔴 Cao | Khung dưới Nguồn / Hiệu ứng / MIDI (kiểu BandLab) | ❌ | Đặc tả ở mục **6.2**. Lát đầu đã chốt: bấm clip mở khung có sẵn |
| 🟢 Thấp | Conflict OT/CRDT cho collab | ❌ | Hiện last-write-wins |

---

### 6.1. Roadmap Editor — thu và chỉnh sửa âm thanh (đặc tả chi tiết để làm sau)

> Đây là danh sách tính năng người thu/sửa âm thanh cần nhưng editor **chưa có** (đối chiếu code ngày 2026-11-30, sau khi có ghi âm micro). Mỗi mục đủ chi tiết để một người khác nhận việc và làm được. Khi làm xong, chuyển hạng mục sang mục **4.4–4.7** và đổi trạng thái ở bảng dưới.

#### Quy tắc chung cho mọi hạng mục

1. **Ba đường âm thanh phải nghe giống nhau:** nghe trực tiếp (`AudioEngine.play`), xuất WAV trên máy (`AudioEngine.renderToWav`) và render server (`backend/src/audio/mixer.ts`, `fx.ts`). Tính năng nào đổi âm thanh phải làm đủ cả ba, nếu không thì bản xuất khác bản nghe.
2. **Dữ liệu mới là tùy chọn (optional)** trong `Clip` / `Track` (`frontend/src/types.ts`) để dự án cũ vẫn mở bình thường. State dự án là JSONB (`z.any()` ở backend) nên không cần migration; field mới tự đi qua lưu dự án và đồng bộ collab.
3. **Chạy cả offline và API.** Tính năng cần server (render, MP3 phía server) thì ghi rõ "chỉ API".
4. **Cài đặt riêng của thiết bị/người dùng** (micro, độ trễ, count-in) lưu trong `AppSettings` (`lib/session.ts`, theo tài khoản), **không** lưu trong state dự án.
5. **i18n EN + VI** cho mọi chuỗi mới (`lib/i18n.ts`, có test kiểm tra đủ khóa).
6. **Test:** logic thuần tách thành hàm trong `frontend/src/lib/` hoặc `audio/` và có unit test; thao tác store thêm vào `editorStore.test.ts`; phần mixer server thêm test backend.
7. **Cẩn thận phím tắt:** trình xử lý phím trong `MusicEditor.tsx` hiện bắt `v`, `c`, `j`, `r` **không kiểm tra Ctrl/Meta** (trừ `r`). Trước khi thêm Ctrl+C / Ctrl+V / Ctrl+D phải thêm điều kiện `!e.ctrlKey && !e.metaKey` cho `v` và `c`, nếu không Ctrl+C sẽ đổi sang công cụ Cut.
8. **Xong một hạng mục khi:** đủ ba đường âm thanh, có test, build xanh, i18n đủ, cập nhật `kế hoạch.md` + `baocao.md`, và đã thử trên trình duyệt.

#### Bảng tổng quan

Độ khó: S (≤ 0,5 ngày), M (1–2 ngày), L (3+ ngày).

| ID | Hạng mục | Ưu tiên | Độ khó | Phụ thuộc | Trạng thái |
|----|----------|---------|--------|-----------|------------|
| E1 | Copy / Paste / Duplicate clip + chọn nhiều clip | 🔴 Cao | M | — | ❌ |
| E2 | Fade in / fade out + gain từng clip | 🔴 Cao | M | — | ❌ |
| E3 | Chọn micro + thanh mức vào + cảnh báo clip (vỡ tiếng) | 🔴 Cao | S | — | ❌ |
| E4 | Bù độ trễ micro + đếm nhịp trước khi thu (count-in) | 🔴 Cao | S–M | E3 | ❌ |
| E5 | Punch in/out + nhiều take | 🔴 Cao | M | E4 | ❌ |
| E6 | Compressor + Noise gate trên track | 🔴 Cao | M–L | — | ❌ |
| E7 | Meter đỉnh (peak) từng track và master | 🔴 Cao | S | — | ❌ |
| M1 | Automation volume / pan | 🟡 Trung | L | E1 (chọn điểm) | ❌ |
| M2 | Reverse + Normalize clip | 🟡 Trung | S | E2 (gain) | ❌ |
| M3 | Time-stretch + pitch-shift / khớp BPM cho loop | 🟡 Trung | L | — | ❌ |
| M4 | Marker, vùng loop kéo được, đổi tempo giữa bài | 🟡 Trung | M | — | ❌ |
| M5 | Quản lý track: kéo đổi thứ tự, đổi tên/màu, chiều cao track | 🟡 Trung | M | — | ❌ |
| M6 | Send / Bus FX dùng chung | 🟡 Trung | L | — | ❌ |
| M7 | Export MP3, stems (từng track), một đoạn đã chọn | 🟡 Trung | M | M4 (vùng chọn) | ❌ |
| M8 | Nhập MIDI bằng keyboard MIDI / bàn phím máy + step sequencer drum | 🟡 Trung | L | — | ❌ |
| L1 | Spectrum + đo độ to (LUFS) | 🟢 Thấp | M | E7 | ❌ |
| L2 | Khử ồn (noise reduction), de-esser | 🟢 Thấp | L | E6 | ❌ |
| L3 | Humanize MIDI, SMF Type 1 nhiều track (đã có ở backlog mục 6) | 🟢 Thấp | M | — | ❌ |
| L4 | Lịch sử phiên bản, comment theo mốc thời gian, OT/CRDT | 🟢 Thấp | L | — | ❌ |

**Thứ tự đề xuất**
- **Đợt A — luồng "thu vocal → chỉnh → xuất":** E3 → E4 → E1 → E2 → E7 → E6 (kèm bản server). Đủ để demo trọn vẹn.
- **Đợt B:** E5, M2, M4, M5, M7.
- **Đợt C:** M1, M6, M8, M3.
- **Đợt D:** nhóm L.

---

#### E1. Copy / Paste / Duplicate clip + chọn nhiều clip

- **Mục tiêu:** lặp và sắp xếp lại đoạn nhạc nhanh, không phải kéo lại từ Browser.
- **Hành vi:**
  - Chọn nhiều clip bằng Shift/Ctrl+click và kéo khung chọn (marquee) trên lane trống.
  - **Ctrl+C** sao chép các clip đang chọn vào clipboard của store (không dùng clipboard hệ điều hành).
  - **Ctrl+V** dán tại vị trí playhead, lên track đang chọn; giữ nguyên khoảng cách tương đối giữa các clip, và giữ track tương đối nếu nhiều track.
  - **Ctrl+D** nhân đôi: đặt ngay sau điểm kết thúc của clip (hoặc của cả nhóm).
  - Kéo một clip trong nhóm thì cả nhóm di chuyển cùng; **Delete** xóa cả nhóm.
  - Mục menu Edit: Copy, Paste, Duplicate, Select All (Ctrl+A).
- **Kỹ thuật:**
  - `editorStore`: thay `selectedClipId` bằng `selectedClipIds: string[]` (giữ `selectedClipId` là clip cuối được chọn cho Piano Roll và các chỗ cũ), thêm `clipboard: {trackOffset, clips}[]`, các action `copyClips`, `pasteClips`, `duplicateClips`, `selectAllClips`.
  - Clip dán/nhân đôi phải có `id` mới; clip MIDI cần `id` mới cho từng nốt (xem cách `splitClip` làm với `uid("n_")`).
  - Logic tính vị trí dán tách thành hàm thuần (ví dụ `lib/clipEdit.ts`) để test.
  - `MusicEditor.tsx`: marquee select, vẽ viền cho nhiều clip, sửa trình xử lý phím (xem quy tắc chung số 7).
  - Dán thành một bước undo duy nhất (`undoable: true`).
- **Tiêu chí hoàn thành:** dán đúng vị trí, nhân đôi đúng, nhóm clip kéo/xóa được, Ctrl+Z hoàn tác cả lần dán, MIDI dán xong sửa nốt không ảnh hưởng bản gốc, dự án cũ mở bình thường; unit test cho hàm dán/nhân đôi (gồm trường hợp dán lên track khác, track đích không đủ).

#### E2. Fade in / fade out + gain từng clip

- **Mục tiêu:** hết tiếng "tách" ở chỗ cắt, chỉnh được to/nhỏ từng clip.
- **Hành vi:** kéo tay cầm ở hai góc trên của clip để đặt độ dài fade in/out (đơn vị beat, hiển thị tam giác mờ trên clip); thanh gain hoặc ô số trong panel clip (−∞…+12 dB); waveform vẽ theo gain. Hai clip liền nhau có thể crossfade (phase 2: kéo mép chồng nhau).
- **Kỹ thuật:**
  - `Clip` thêm `gain?: number` (dB, mặc định 0), `fadeIn?: number`, `fadeOut?: number` (beat, mặc định 0). Tổng fadeIn + fadeOut không vượt `duration`.
  - `AudioEngine.play`: mỗi clip đã có `AudioBufferSourceNode`; chèn `GainNode` riêng cho clip, đặt `gain.setValueAtTime` + `linearRampToValueAtTime` cho fade (tính theo `t0`, `spb`, `fromBeat`; nhớ trường hợp bắt đầu phát giữa clip hoặc giữa vùng fade).
  - `renderToWav` (offline context) dùng chung logic trên; server: áp envelope theo mẫu trong `backend/src/audio/mixer.ts`.
  - Tách hàm thuần `fadeGainAt(clip, beat)` dùng chung để test và để vẽ envelope trên UI.
  - `ClipContent` (`MusicEditor.tsx`): vẽ envelope, tay cầm kéo, tooltip.
- **Tiêu chí hoàn thành:** nghe và xuất ra có fade giống nhau (so sánh biên độ mẫu đầu/cuối clip ≈ 0 ở cả client và server); gain ±dB đúng; phát bắt đầu giữa vùng fade không bị nhảy; unit test `fadeGainAt`, test mixer server với một clip có fade.

#### E3. Chọn micro + thanh mức vào + cảnh báo clip

- **Mục tiêu:** biết micro có tín hiệu trước khi thu và không thu bị vỡ tiếng.
- **Hành vi:** menu chọn thiết bị vào trong Settings và/hoặc cạnh nút Record (liệt kê `enumerateDevices`, `audioinput`); thanh mức vào hiển thị khi track được Arm (kể cả chưa thu); vạch đỏ + giữ mức đỉnh vài giây khi vượt −1 dBFS; cảnh báo sau khi thu nếu có đoạn vỡ tiếng. Có công tắc **bật/tắt echoCancellation, noiseSuppression, autoGainControl** (mặc định tắt cho nhạc cụ, bật cho giọng nói qua loa).
- **Kỹ thuật:**
  - `audio/recorder.ts`: `MicRecorder.open({deviceId, echoCancellation, noiseSuppression, autoGainControl})`; thêm `AnalyserNode` nối từ stream để đọc mức (`getFloatTimeDomainData`, lấy max abs → peak, tính dBFS).
  - Mở micro sớm khi Arm (cần quyền) và đóng khi bỏ Arm hoặc rời editor; không giữ micro mở khi không cần.
  - `AppSettings` thêm `inputDeviceId?`, `micEchoCancel?`, `micNoiseSuppress?`, `micAutoGain?`; `SettingsPanel.tsx` thêm khối "Recording"; nhãn thiết bị chỉ có sau khi cấp quyền, nhớ xử lý `devicechange`.
  - Thiết bị đã lưu không còn thì quay về mặc định, không báo lỗi.
- **Tiêu chí hoàn thành:** chọn đúng micro, đổi thiết bị khi đang Arm hoạt động, thanh mức nhảy theo tiếng, hiện cảnh báo clip, micro được tắt khi bỏ Arm; mock `enumerateDevices` / `getUserMedia` để test logic chọn thiết bị và tính dBFS.

#### E4. Bù độ trễ micro + count-in

- **Mục tiêu:** bản thu khớp nhịp với nhạc nền; có vài nhịp chuẩn bị trước khi thu.
- **Hành vi:** ô "Độ trễ ghi âm (ms)" trong Settings (có thể âm/dương), nút **Đo tự động** (phát tiếng click ra loa và thu lại qua micro, tìm độ lệch bằng tương quan; yêu cầu tai nghe không bịt kín hoặc loa gần micro); **Count-in**: 0 / 1 / 2 bar, phát metronome trước khi thu thật sự, hiển thị đếm ngược trên LCD.
- **Kỹ thuật:**
  - `startRecording`: nếu có count-in, phát từ `positionBeats − countInBeats` (không dưới 0 thì dùng pre-roll bằng thời gian chờ), bắt đầu `recorder.begin()` đúng lúc đến `startBeat`.
  - Bù trễ: khi tạo clip đặt `offset = latencyMs / 1000` (cắt phần đầu bản thu), hoặc dịch `start` về trước một lượng tương ứng; chọn cách cắt `offset` để không có clip bắt đầu ở beat âm.
  - Dùng `AudioContext.baseLatency + outputLatency` làm gợi ý mặc định; cho người dùng tự chỉnh.
  - `AppSettings`: `recordLatencyMs`, `countInBars`.
- **Tiêu chí hoàn thành:** thu cùng metronome rồi nhìn waveform: transient trùng vạch nhịp sau khi bù (sai số < 10 ms); count-in đúng số bar; unit test cho hàm tính `offset`/`start` từ độ trễ (đặt trong `audio/recorder.ts` hoặc `lib/`).

#### E5. Punch in/out + nhiều take

- **Mục tiêu:** thu lại chính xác đoạn hỏng mà không phải thu lại cả bài; giữ nhiều bản thu để chọn.
- **Hành vi:** kéo trên ruler để chọn vùng punch (tô màu); khi Record, phát từ pre-roll (1–2 bar trước vùng), chỉ **giữ phần bản thu nằm trong vùng**, phần clip cũ nằm dưới vùng bị cắt đi (split tại hai mép, bỏ đoạn giữa). Giai đoạn 2 — **take lanes**: giữ các take cũ trong cùng track (xếp lớp), chọn take đang nghe, hoặc cắt ghép (comping) từ nhiều take.
- **Kỹ thuật:**
  - Dùng chung vùng chọn với M4 (loop region): `ProjectState` hoặc state editor thêm `punchRegion?: {start, end}`.
  - Dùng lại `splitClip` + `removeClip` trong cùng một bước undo khi chèn take.
  - Take lanes: `Clip.takeGroupId?`, `Clip.takeIndex?`, `Track.activeTakes` hoặc cờ `muted` theo clip; UI mở rộng track thành nhiều làn.
- **Tiêu chí hoàn thành:** thu lại đoạn giữa clip dài chỉ thay phần giữa, hai đầu không đổi; Ctrl+Z trả về trạng thái cũ trong một bước; unit test cho hàm "chèn take vào vùng" (nhiều clip chồng, vùng chạm mép clip).

#### E6. Compressor + Noise gate trên track

- **Mục tiêu:** chuỗi xử lý giọng hát cơ bản (EQ → compressor → reverb).
- **Hành vi:** tab Effects (hoặc Mixer) có khối **Compressor** (threshold, ratio, attack, release, makeup gain, bật/tắt, đồng hồ gain reduction) và **Gate** (threshold, attack, release, bật/tắt). Preset "Vocal", "Drum bus".
- **Kỹ thuật:**
  - `Track` thêm `comp?: {on, threshold, ratio, attack, release, makeup}` và `gate?: {on, threshold, attack, release}` (giữ cùng kiểu với `eq`, `reverb`, `delay` hiện có).
  - Frontend: `AudioEngine.buildChain` thêm `DynamicsCompressorNode` (compressor); gate không có node sẵn → dùng `AudioWorklet` (khuyến nghị) hoặc vòng điều khiển gain bằng `AnalyserNode`. Thứ tự chuỗi: gate → EQ → compressor → send FX.
  - Server: cài đặt cùng thuật toán trong `backend/src/audio/fx.ts` (envelope follower + gain computer) để **kết quả gần khớp** với bản nghe; ghi rõ rằng `DynamicsCompressorNode` của trình duyệt có đường cong riêng nên so khớp theo tai và theo mức đỉnh, không theo từng mẫu.
  - Đồng hồ gain reduction: `compressor.reduction`.
- **Tiêu chí hoàn thành:** ratio 4:1 giảm đỉnh đúng mức mong đợi trên tín hiệu thử; gate cắt tiếng nhỏ hơn ngưỡng; bản xuất server có mức tương đương bản nghe (chênh < 2 dB); test backend render một tín hiệu sin có compressor và so biên độ.

#### E7. Meter đỉnh (peak) từng track và master

- **Mục tiêu:** thấy được khi nào vượt 0 dB.
- **Hành vi:** meter hiện đỉnh tức thời + vạch giữ đỉnh (peak hold ~1,5 s) + chấm đỏ "clip" bám lại đến khi bấm xóa; thang dB (−60…0); vừa có RMS vừa có peak.
- **Kỹ thuật:** `AudioEngine.getTrackLevel` / `getMasterLevel` hiện tính RMS (`rms(analyser)`); thêm `getTrackPeak` / `getMasterPeak` đọc `getFloatTimeDomainData` lấy max |x|, giữ đỉnh ở phía store hoặc component để không làm engine phình. Dùng chung cho thanh mức vào ở E3.
- **Tiêu chí hoàn thành:** tín hiệu thử 0 dBFS làm meter tới đỉnh và bật chấm clip; hết tín hiệu thì đỉnh giảm theo thời gian; hàm quy đổi biên độ ↔ dB có unit test.

#### M1. Automation volume / pan

- **Hành vi:** mở "làn automation" dưới track (menu chọn tham số: Volume / Pan); click để thêm điểm, kéo điểm, chuột phải xóa; đường nối tuyến tính (phase 2: cong); snap theo grid; đang phát thì giá trị fader chạy theo.
- **Kỹ thuật:** `Track.automation?: { volume?: {beat, value}[]; pan?: {beat, value}[] }`, mảng luôn sắp xếp theo `beat`. Engine lập lịch bằng `AudioParam.setValueAtTime` / `linearRampToValueAtTime` từ `fromBeat` khi `play`; `renderToWav` dùng chung; server nội suy theo khối trong `mixer.ts`. Hàm thuần `valueAt(points, beat)` cho UI, test và server.
- **Tiêu chí hoàn thành:** nghe, xuất máy và server cho cùng đường cong; phát từ giữa đoạn có automation nhận đúng giá trị khởi điểm; undo/redo; test `valueAt` (trước điểm đầu, giữa hai điểm, sau điểm cuối, hai điểm trùng beat).

#### M2. Reverse + Normalize clip

- **Hành vi:** menu Edit hoặc chuột phải clip: Reverse (đảo ngược), Normalize (đưa đỉnh clip về −1 dBFS).
- **Kỹ thuật:** không phá hủy: `Clip.reversed?: boolean`; Normalize tính từ đỉnh toàn buffer (`getClipBuffer`) rồi **ghi vào `Clip.gain`** (dùng lại E2). Engine giữ cache buffer đảo theo `assetId`; server đảo mẫu khi đọc. Offset và `splitClip` cần xử lý đúng khi clip đã đảo (offset tính từ cuối nguồn).
- **Tiêu chí hoàn thành:** đảo hai lần về như cũ; cắt clip đã đảo vẫn nghe đúng; normalize xong đỉnh ≈ −1 dBFS; test hàm tính offset cho clip đảo và hàm tính gain normalize.

#### M3. Time-stretch + pitch-shift / khớp BPM

- **Hành vi:** thuộc tính clip "Stretch (%)" và "Pitch (semitone)"; nút "Khớp BPM dự án" khi biết BPM gốc (`Asset.bpm` hoặc nhập tay).
- **Kỹ thuật:** Web Audio chỉ có `playbackRate` (đổi cả cao độ). Để giữ cao độ cần thuật toán riêng: dùng WASM (Rubber Band, SoundTouch) trong Worker. **Khuyến nghị "bake":** xử lý trước thành asset mới (cache theo `assetId + stretch + pitch`) để cả ba đường âm thanh dùng chung file đã xử lý, tránh phải cài thuật toán lần hai ở server; phase 1 chỉ làm `playbackRate` (kèm nhãn cảnh báo đổi cao độ). Cần cảnh giác quota lưu trữ và thời gian xử lý với file dài.
- **Tiêu chí hoàn thành:** loop 100 BPM khớp dự án 120 BPM nghe đúng nhịp; cao độ giữ nguyên khi chỉ stretch (phase 2); có thanh tiến trình khi xử lý lâu.

#### M4. Marker, vùng loop kéo được, đổi tempo giữa bài

- **Hành vi:** vùng loop kéo trên ruler (thay vì loop cả bài), có thể đồng thời là vùng punch (E5) và vùng export (M7); thêm/đặt tên marker, nhảy tới marker; đường tempo (điểm đổi BPM) trên ruler.
- **Kỹ thuật:** `ProjectState` thêm `loopRegion?`, `markers?: {id, beat, name}[]`, `tempoMap?: {beat, bpm}[]`. Đổi tempo giữa bài là thay đổi lớn: mọi chỗ quy đổi beat ↔ giây (`spb = 60 / bpm`) trong `AudioEngine`, `editorStore.splitClip` (tính `offset`), ruler/LCD, render client và server phải dùng hàm `beatToSeconds(tempoMap, beat)` chung. **Làm marker + loop region trước, tempo map để sau.**
- **Tiêu chí hoàn thành:** loop đúng vùng chọn; marker lưu và đồng bộ collab; (khi làm tempo map) cắt clip audio sau điểm đổi tempo vẫn đúng offset; test hàm `beatToSeconds`.

#### M5. Quản lý track

- **Hành vi:** kéo-thả đổi thứ tự track; double-click đổi tên; chọn màu track; thanh kéo chiều cao track (hiện cố định `TRACK_H = 64`); thu gọn/mở rộng.
- **Kỹ thuật:** `moveTrack(id, toIndex)` trong store (undo được); `Track.height?: number`; `MusicEditor.tsx` đang dùng hằng `TRACK_H` ở lane và header nên cần thay bằng chiều cao theo track, giữ đồng bộ giữa header và lane; mixer sắp theo cùng thứ tự.
- **Tiêu chí hoàn thành:** đổi thứ tự không làm lệch clip/lane/mixer; đổi tên và màu đồng bộ cho collab; dự án cũ vẫn dùng chiều cao mặc định.

#### M6. Send / Bus FX dùng chung

- **Hành vi:** track `bus` (kiểu `TrackType` đã có sẵn nhưng UI chưa dùng) làm kênh nhận; mỗi track có núm "Send" gửi tín hiệu tới bus; bus có chuỗi FX riêng (ví dụ một reverb chung cho cả bài); một track có thể định tuyến đầu ra vào bus.
- **Kỹ thuật:** `Track.sends?: {busId, amount}[]`, `Track.output?: busId`; engine nối `GainNode` send → `chain.input` của bus; tránh vòng lặp định tuyến (bus gửi vào chính nó); server mixer phải mô phỏng cùng đồ thị. Hiện reverb/delay đang là hiệu ứng riêng từng track (dùng chung convolver/delay ở engine), cần tách rõ khi có bus.
- **Tiêu chí hoàn thành:** hai track gửi vào một reverb bus nghe giống nhau ở nghe/xuất máy/server; xóa bus thì các send tương ứng bị gỡ; test phát hiện vòng lặp định tuyến.

#### M7. Export MP3, stems, một đoạn đã chọn

- **Hành vi:** modal Export chọn định dạng (WAV/MP3), phạm vi (cả bài / vùng loop), và "Xuất từng track riêng (stems)" (nén thành ZIP).
- **Kỹ thuật:** MP3 phía máy bằng thư viện `lamejs` (WASM/JS); phía server cần encoder (ffmpeg hoặc lamejs trong worker — kiểm tra môi trường deploy Render/Railway có ffmpeg không). Stems = render lần lượt từng track (solo) bằng đường render hiện có. Vùng đoạn dựa vào M4. Cập nhật kích thước file/thời lượng ước tính trong modal.
- **Tiêu chí hoàn thành:** MP3 phát được trên trình phát ngoài, độ dài đúng vùng chọn; stems cộng lại ≈ bản mix cả bài (sai lệch nhỏ do limiter master); file tải về có tên rõ ràng (tên dự án + tên track).

#### M8. Nhập MIDI bằng keyboard MIDI / bàn phím máy + step sequencer drum

- **Hành vi:**
  - Cho phép **Arm cả track synth/drum** (hiện chỉ Arm track audio); khi thu, nốt chơi trên keyboard MIDI (Web MIDI, chỉ Chrome/Edge) hoặc phím máy tính (hàng `A…L` như piano) được ghi vào clip MIDI tại playhead, có thể quantize ngay sau khi thu (`quantizeNotes`).
  - **Step sequencer** cho track drum: lưới 16 bước × các tiếng trống, bấm ô để bật/tắt, tạo/ghi vào clip MIDI.
- **Kỹ thuật:** `navigator.requestMIDIAccess()`, xử lý message `0x90/0x80` (note on/off, velocity); điều khiển synth hiện có (`scheduleMidiNote` dùng oscillator) bằng hàm phát nốt tức thời để nghe khi chơi; nốt ghi vào `Clip.notes` với `start` tính theo beat từ vị trí phát. Cần nới điều kiện trong `toggleArm`/`startRecording` (hiện chặn theo `type !== "audio"`) và tách đường thu audio khỏi đường thu MIDI.
- **Tiêu chí hoàn thành:** chơi phím máy tính nghe tiếng ngay; thu một đoạn rồi mở Piano Roll thấy đúng nốt; step sequencer tạo clip phát đúng nhịp; unit test hàm quy đổi thời điểm → beat và tạo nốt từ sự kiện (không cần thiết bị MIDI thật).

#### Nhóm L — làm sau cùng

- **L1 Spectrum + LUFS:** `AnalyserNode.getFloatFrequencyData` cho phổ; LUFS tích hợp theo ITU-R BS.1770 (K-weighting, cổng −70 LUFS) tính trên bản render (có thể làm ở render server và trả kèm kết quả). Hiển thị trong modal Export và/hoặc panel master.
- **L2 Khử ồn, de-esser:** khử ồn thật cần mô hình/thuật toán nặng (RNNoise WASM); de-esser là compressor theo dải tần (dựa trên E6 + bộ lọc). Chỉ làm khi E6 xong.
- **L3 Humanize MIDI, SMF Type 1:** humanize = dịch ngẫu nhiên `start` và `velocity` trong biên độ cho phép, có hạt giống (seed) để lặp lại được; SMF Type 1 = mỗi track một `Track` MIDI trong tệp (`@tonejs/midi` đã dùng cho import/export một clip).
- **L4 Lịch sử phiên bản, comment, OT/CRDT:** lưu snapshot `state` theo version (bảng mới `project_versions`), xem và khôi phục; comment gắn mốc `beat` + `trackId`; đồng bộ nhiều người sửa cùng lúc cần OT/CRDT thay cho "ghi đè theo version cuối" hiện tại — nên làm sau khi mô hình dữ liệu (E/M ở trên) ổn định để không phải viết lại.

---

### 6.2. Khung dưới Studio — Nguồn, Hiệu ứng, trình chỉnh MIDI

> Đối chiếu ảnh BandLab Studio (trang studio cần đăng nhập, nên danh sách này lấy từ ảnh giao diện Nguồn / Hiệu ứng / Trình chỉnh MIDI, không lấy token màu bằng công cụ đo). MusicLab đã có khung dưới với ba tab Mixer, Effects, MIDI. Bấm một clip **chỉ chọn clip**, chưa đổi tab. Mục này là việc của lần hoàn thiện kế tiếp. Khi xong một hạng mục, chuyển sang mục 4.5 hoặc 4.6.

#### Đã chốt làm trước (chưa cần máy trống mới)

Bấm một lần vào clip trên timeline thì chọn clip đó và chuyển khung dưới sang đúng nội dung. Kéo clip vẫn để di chuyển, kéo mép vẫn để đổi độ dài. Bấm tên track hoặc chỗ trống trên lane giữ như hiện tại.

- Clip **audio** mở phần điều khiển track đang có: volume, pan, EQ (nút bật), reverb, delay.
- Clip **MIDI hoặc drum** mở Piano Roll đang có (`PianoRoll.tsx`), đúng clip vừa bấm.
- Chưa làm ở lát này: AutoPitch, chọn micro, nút giám sát, lưới pad 808, bàn phím ảo, chuỗi thẻ FX.

#### Nút + Add Track mở menu chọn loại

Hiện nút **+ Add Track** tạo ngay một track audio. Ảnh BandLab bấm nút đó thì mở một menu ngay dưới nút, tiêu đề kiểu "Bài hát mới", mỗi dòng là một loại track có icon màu và một câu mô tả. Bấm ra ngoài hoặc bấm lại nút thì đóng menu.

Sáu dòng trên ảnh và cách làm:

| Dòng trên ảnh | Tạo track | Lần này |
|---------------|-----------|---------|
| Giọng nói / Âm thanh | `audio` | Làm. Mô tả ghi thu âm. AutoPitch chưa có nên không hứa trên câu mô tả |
| Nhạc cụ ảo | `synth` | Làm. Mở Piano Roll của track vừa tạo |
| Máy đánh trống | `drum` | Làm. Mở Piano Roll (lưới step để sau, mục Nguồn) |
| Mẫu (biến một file thành nhạc cụ) | chưa có loại track | Hiện dòng, không bấm được, nhãn "Chưa có" |
| Đàn guitar | chưa có loại riêng | Hiện dòng, không bấm được, nhãn "Chưa có" |
| Bass | chưa có loại riêng | Hiện dòng, không bấm được, nhãn "Chưa có" |

Ba dòng làm được phải tạo track thật, chọn track đó, và mở khung dưới đúng loại như phần đã chốt. Menu Track trên thanh trên (Add Audio / MIDI / Drum) gọi cùng một hàm, không tạo thêm đường riêng. Guitar và bass sau này là preset của nhạc cụ ảo, không cần loại track mới. Sampler cần một loại track riêng, để sau.

#### Nguồn — những gì ảnh có và editor chưa có

Khung nguồn đổi theo loại track. Thanh tab dưới cùng giống ảnh: **Nguồn**, **Hiệu ứng**, và lối vào trình chỉnh (MIDI hoặc phím). Tiêu đề khung là tên track, có nút đóng (thu nhỏ khung, không xóa track).

**Track drum** (ảnh máy đánh trống):

- Chọn bộ trống (trước/sau). Bộ đầu tiên là một kit đơn giản kiểu 808, map vào tiếng drum engine đang có.
- Hai công cụ: chọn và bút. Phím `V` về công cụ chọn.
- Độ phân giải lưới: 1 thanh (16 bước), sau này 1/8 và 1/16.
- **Swing** 0–100%, đẩy các bước lẻ muộn hơn.
- **Nghe mẫu**: bấm một hàng trống thì nghe tiếng đó.
- Lưới step: mỗi hàng một tiếng (Một, B, C…), nút thêm hàng. Bấm ô để bật/tắt nốt trong clip MIDI của vùng đang chọn.
- Cùng dữ liệu với Piano Roll: một ô step là một nốt trong `Clip.notes`. Trùng với **M8** ở mục 6.1; làm một lần, dùng chung.

**Track synth** (ảnh dây bass và Studio Grand):

- Chọn tiếng (ít nhất hai preset: bass và piano). Chỉ đổi âm sắc oscillator/synth hiện có, chưa cần thư viện sample.
- Hai chế độ: **Bàn phím** (mỗi phím một nốt) và **Phím thông minh** (một phím ra một hợp âm trong thang).
- Octave −/+, nút **Duy trì** (sustain: nhả phím mà nốt còn kêu đến khi bấm lại).
- Khóa thang: nốt gốc + trưởng/thứ. Phím ngoài thang không kêu ở chế độ thông minh.
- **Hợp âm thông minh** và nút lan rộng (đảo hợp âm rộng hơn một quãng tám).
- **Arpeggiator**: bật/tắt và một núm tốc độ (chia theo nhịp, ví dụ 1/8 và 1/16).
- Bàn phím vẽ trên màn hình, có nhãn phím máy (`A S D…`). Chơi được khi đang phát, và ghi vào clip nếu track đang Arm. Phần ghi nốt trùng **M8**.

#### Hiệu ứng — chuỗi thẻ, không chỉ ba nút

Hiện EQ là một nút bật (peaking +4 dB tại 1.2 kHz), reverb và delay là một slider wet. Ảnh BandLab là một **dãy thẻ cuộn ngang**, mỗi thẻ một hiệu ứng, cột phải giữ volume, pan và reverb.

Mỗi thẻ có nút bật/tắt và nút gỡ. Phía trái dãy có tên preset của track, nút lưu preset, và một mix chung (0–100%). Preset lưu trong state dự án, chưa cần kho preset dùng chung.

Thứ tự thẻ làm trong lần này, bám ảnh và những gì 6.1 đã hẹn:

| Thẻ | Núm trên ảnh | Việc cần làm | Đã có |
|-----|----------------|--------------|--------|
| EQ 3 băng | Thấp, Giữa, Cao, tần số giữa | Ba biquad (low shelf, peaking, high shelf), núm dB và tần số giữa | Chỉ một nút EQ cố định |
| Compressor | Tấn công, phát hành, ngưỡng, tỷ lệ, đầu gối | `DynamicsCompressorNode`. Trùng **E6** | Chưa có trên track |
| Cổng chống nhiễu | Ngưỡng, tấn công, phát hành, đường ngưỡng | Gate trước compressor. Trùng **E6** | Chưa có |
| De-esser | Ngưỡng, tần số | Compressor chỉ trên dải tần đã chọn. Trùng **L2**, làm sau EQ và compressor | Chưa có |
| Reverb | Cột phải, không phải thẻ giữa | Giữ slider wet hiện có, đưa vào cột phải của tab | Đã có |
| Delay | Không thấy trên ảnh này | Giữ slider wet, thêm một thẻ nếu còn chỗ | Đã có |

Volume và pan nằm ở cột phải, dùng đúng giá trị track hiện có. Nghe thử và xuất file (máy và server) phải ra cùng một chuỗi. Thứ tự: cổng → EQ → compressor → de-esser → delay → reverb send.

#### Trình chỉnh MIDI — thanh công cụ bên trái piano roll

Piano Roll đã vẽ, kéo, xóa nốt, có velocity lane, quantize và import/export `.mid`. Ảnh thêm một **cột công cụ** bên trái lưới:

- Công cụ bút và công cụ chọn. `V` về công cụ chọn.
- Ô **vận tốc** của nốt đang chọn (1–127), sửa được. Lane velocity phía dưới vẫn giữ.
- **Ngẫu nhiên**: xáo nhẹ vị trí và vận tốc của nốt đang chọn.
- **Legato**: kéo dài nốt đến sát nốt sau trong cùng clip.
- **Humanize** kèm núm lượng. Trùng **L3**: dịch `start` và `velocity` trong biên độ, có seed để làm lại được.
- Grid (ảnh đang để 1/16). Dùng `quantizeNotes` đã có.
- **Chuyển vị** +1, −1, +12, −12 bán cung, kẹp trong 0–127.
- **Xem thông minh**: chỉ tô các hàng nốt thuộc thang đã chọn ở phần Nguồn. Không xóa nốt ngoài thang.

Bấm clip MIDI hoặc drum thì mở đúng khung này và cuộn tới vùng clip. Nốt mới vẽ bằng bút nằm trong clip đó.

#### Ngoài phạm vi lần này

AutoPitch, chọn thiết bị micro, nút giám sát đầu vào, và thư viện sample kiểu "SOFAYGO" không nằm trong 6.2. Ảnh có các control đó; chúng cần đường thu và catalog riêng, làm sau khi Nguồn và chuỗi FX ở trên chạy được.

---

## 7. Cấu trúc thư mục quan trọng

```
MusicLab/
├── frontend/
│   ├── public/             # logo-musiclab.png (static)
│   └── src/
│       ├── app/pages/          # Landing, Login, Dashboard, Editor, Library, Profile, Admin
│       ├── app/components/     # PianoRoll, SidebarLayout, SettingsPanel, MusicLabLogo
│       ├── audio/              # AudioEngine, midiIo, quantize, synth
│       ├── store/              # authStore, editorStore, collabStore, localeStore
│       ├── services/           # auth, projects, assets, collab, render
│       └── lib/                # api, i18n, session, useAppSettings, csv, waveform, dashboardNav, profileMeta, imageUpload
├── backend/src/
│   ├── modules/            # auth, projects, assets, admin, render, collab
│   ├── audio/              # mixer, fx (EQ/reverb/delay) cho server render
│   ├── worker/             # BullMQ render worker
│   └── db/schema.sql       # PostgreSQL schema
├── docs/                   # Đặc tả nghiệp vụ & kế hoạch (folder này)
├── deploy/                 # Hướng dẫn deploy
└── nginx/                  # Production proxy
```

---

## 8. Ghi chú khi cập nhật file này

Khi hoàn thành một tính năng mới:

1. Đổi trạng thái trong bảng mục **4.x** tương ứng (❌ → ⚠️ → ✅).
2. Bổ sung **Cách dùng** ngắn gọn (phím tắt, đường dẫn, menu).
3. Cập nhật **Cập nhật lần cuối** ở đầu file.
4. Nếu là phase mới — thêm vào mục **2** hoặc chuyển hạng mục từ mục **6** sang mục **4**.

---

*Tài liệu này là bản tóm tắt vận hành; chi tiết đặc tả gốc vẫn nằm trong [`web MusicLab.md`](web%20MusicLab.md) và [`mô tả sơ bộ.md`](mô%20tả%20sơ%20bộ.md).*
