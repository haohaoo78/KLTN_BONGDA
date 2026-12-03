# SÂN CỎ — Design System và giao diện công khai, Prompt 1

Ngày thực hiện: 28/11/2026. Môi trường nghiệm thu: Docker chính thức tại `http://localhost:5173`.

## Phạm vi

Hoàn thiện các component khách đã có trong source, triển khai chúng lên web-client Docker và kiểm tra bằng phiên chưa đăng nhập. Tham chiếu [báo cáo hiện trạng](./UI_UX_CURRENT_STATE_REPORT.md), bao gồm hai ảnh giao diện được nhúng trong báo cáo.

Trang chủ có hero ảnh bóng đá tĩnh, trung tâm trận đấu nền tối, ba giải nổi bật, lịch/BXH, đội bóng compact và footer công khai. Các trang Giải đấu, Lịch & kết quả, Bảng xếp hạng, Đội bóng dùng page header gọn. Nội dung nghiệp vụ bên trong các trang chức năng tiếp tục dùng component hiện hữu.

Không sửa API, database, migration, RBAC, dữ liệu giải, quy trình BTC, tác nghiệp trọng tài hoặc luồng xác thực. Chỉ build/recreate web-client với `--no-deps`, giữ nguyên các container backend và volume. Không seed/reset hoặc tạo dữ liệu phục vụ ảnh chụp.

## Design System có thể áp dụng từng actor

Nguồn token và primitive: [design-system.css](../../apps/web-client/src/design-system.css). Các workspace hiện hữu tiếp tục dùng style cũ. Actor chỉ nhận hệ thống mới khi chủ động thêm `.sc-ui` và component/class tương ứng; không thêm `.sc-ui` hàng loạt trong Prompt 1.

| Nhóm | Quy ước |
| --- | --- |
| Thương hiệu | Cam `#FF5000`, đen `#141414`; giữ chữ SÂN CỎ và nhận diện khiên/bóng đá |
| Nền/bề mặt | `#F4F5F7` / `#FFFFFF` |
| Chữ | Chính `#242424`, phụ `#757575`; chữ phụ trên nền xám dùng màu đậm hơn khi cần bảo đảm khả năng đọc |
| Font | Inter, Noto Sans, Segoe UI, Arial; dùng font có sẵn và hỗ trợ tiếng Việt |
| Typography | Menu 14px trên desktop, nội dung chính 14–16px; tiêu đề trang 28–36px; hero có thang chữ riêng |
| Khoảng cách | Token 4, 8, 12, 16, 24, 32, 48px; vùng nội dung tối đa 1440px |
| Điều khiển | Cao 44px; bo 4px; bề mặt bo 6–8px; focus-visible cam |
| Primitive opt-in | `.sc-button`, primary/secondary, `.sc-input`, `.sc-surface`, `.sc-badge` và success/warning/danger |
| Trạng thái | Loading skeleton, empty/unpublished, error/retry; không thay dữ liệu API bằng dữ liệu mẫu |
| Chuyển động | Hover nhẹ; skeleton tôn trọng `prefers-reduced-motion`; không video/slider tự chạy |

CSS khách được giới hạn dưới `.guest-public`; chỉ khung `!user` nhận lớp này. Các token legacy cần cho component tái sử dụng được ghi đè bên trong khung khách, không ghi đè toàn cục cho actor khác.

## Hành vi và nguồn dữ liệu

- Menu khách là allowlist năm mục: Trang chủ, Giải đấu, Lịch & kết quả, Bảng xếp hạng, Đội bóng. Header/footer khách và sidebar tài khoản có điều kiện render theo session, không dùng CSS để che các menu cá nhân.
- Hero dùng [ảnh minh họa sẵn có](../../apps/web-client/public/images/student-football-hero.jpg), có alt và kích thước khai báo. Hai CTA chuyển vào các section chính thức.
- Trung tâm trận đấu tái sử dụng preview của [LiveMatchCenterPanel](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx): fixtures công khai, lịch `PUBLISHED`, đội được công bố, tỷ số và SSE hiện hữu. Nhãn kết nối chỉ dựa trên trạng thái EventSource thực tế. Tabs hỗ trợ chuột, Tab, phím mũi tên, Home và End.
- Giải nổi bật lấy từ danh sách API, loại `DRAFT`, ưu tiên đang diễn ra → mở đăng ký → sắp khởi tranh. Tên giải giữ nguyên. Hiển thị trường/BTC, loại giải, thể thức, thời gian và quy mô theo trường dữ liệu có thật.
- Lịch rút gọn phân nhóm theo ngày/giải và lọc theo giải/ngày/trạng thái. Các hàng dẫn đến route chi tiết trận đang có.
- BXH lấy `/fixtures/group-standings/public`, dùng `goalDifference` đúng model; không cộng tỷ số trực tiếp vào bảng điểm. Chọn giải/bảng; giải knockout dẫn tới chi tiết giải có sơ đồ hiện hữu. Lỗi `PUBLISHED_DRAW_REQUIRED` được trình bày là chưa công bố; lỗi tải là error có retry. Dữ liệu BXH được tải lại khi feed trận cập nhật.
- Danh sách đội dùng `/public/teams` và chức năng hồ sơ công khai hiện hữu. Không tạo route/demo mới.
- Điều hướng khách lưu section trong History API để back/reload khôi phục được trang đang xem. Chọn trang từ footer trở về đầu trang. Header đăng nhập/đăng ký giữ anchor và form xác thực hiện có.

## File nguồn đã chỉnh trong lượt này

| File | Thay đổi |
| --- | --- |
| [App.tsx](../../apps/web-client/src/App.tsx) | Dùng page header khách riêng, skip target, khôi phục section khi reload, scroll khi chuyển mục; thêm error/retry cho danh sách giải khách; thay emoji trên banner card bằng SVG riêng cho khách |
| [GuestPublicLayout.tsx](../../apps/web-client/src/components/GuestPublicLayout.tsx) | Component page header compact và skip link; tiếp tục dùng header/footer khách có sẵn |
| [GuestHomePage.tsx](../../apps/web-client/src/components/GuestHomePage.tsx) | Sửa trường hiệu số, ngày không hợp lệ, nhãn kết quả dựa trên projection chính thức, cập nhật BXH theo feed, bàn phím cho tabs |
| [LiveMatchCenterPanel.tsx](../../apps/web-client/src/components/LiveMatchCenterPanel.tsx) | Báo lỗi tải kết quả ở chế độ preview khách thay vì biến lỗi thành dữ liệu rỗng; nhánh actor khác giữ hành vi hiện hữu |
| [guest-public.css](../../apps/web-client/src/components/guest-public.css) | Style giới hạn khách, page header, typography dễ đọc hơn, responsive, skin form tái sử dụng và banner card đen/cam không gradient |
| [design-system.css](../../apps/web-client/src/design-system.css) | Bổ sung token trạng thái và primitive opt-in cho button/input/badge |

Ảnh hero, khung khách và phần lớn bố cục trang chủ đã có ở HEAD khi bắt đầu nhiệm vụ này; lượt này hoàn thiện, sửa lỗi và triển khai/kiểm tra chúng, không tạo thêm bản sao.

## Kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| `corepack pnpm --filter @sfl/web-client typecheck` | Qua; lỗi `FixtureStanding.gd` có sẵn lúc bắt đầu đã được sửa thành `goalDifference` |
| `docker compose --profile apps config --quiet` | Qua |
| `docker compose --profile apps up --build --no-deps -d web-client` | Build thành công shared + Vite, recreate riêng web-client |
| `docker compose ps` | Web-client running; năm backend, Gateway, PostgreSQL và Redis đều healthy |
| `node --test scripts/refereePortal.test.cjs`, chạy tại web-client | 39/39 kiểm tra có sẵn qua; không thay source trọng tài |
| Chrome headless, context mới không cookie, Docker `localhost:5173` | 13 nhóm kiểm tra qua, không có lỗi JavaScript và không có request ghi nghiệp vụ |
| `git diff --check` | Qua |

Các nhóm kiểm tra trình duyệt gồm: session `/auth/me` trả 401 và đúng allowlist menu; header/footer; dữ liệu giải từ API và ảnh hero; ba tab trận với bàn phím; lọc/reset lịch; giải knockout mở chi tiết hiện hữu; responsive; mở/đóng menu mobile bằng chọn mục và Escape; bốn trang chức năng, back/reload và điều hướng footer; mở hồ sơ đội hiện hữu; chuyển form đăng nhập/đăng ký; lỗi tải danh bạ đội và retry; lỗi tải danh sách giải và retry; ảnh chụp cuối cùng. Phép thử lỗi chỉ hủy request thật trong trình duyệt rồi bỏ chặn để thử lại, không trả JSON giả hoặc sửa dữ liệu máy chủ.

| Chiều rộng viewport | Tràn ngang | Hero | Lịch/BXH |
| --- | --- | --- | --- |
| 1440px | Không | 348px, chữ không bị cắt | 867px / 469px, tương đương 65/35 sau khi trừ gap |
| 1024px | Không | 348px, chữ không bị cắt | Hai cột |
| 768px | Không | 340px, chữ không bị cắt | Một cột, menu thu gọn |
| 390px | Không | Nội dung/ảnh xếp dọc | Một cột, menu thu gọn |
| 320px | Không | Nội dung/ảnh xếp dọc, CTA xuống dòng | Một cột, menu thu gọn |

Kiểm tra tương phản theo màu khai báo: cam/đen **5,61:1**, trắng/đen **18,42:1**, chữ chính/nền **14,23:1**, chữ `#676767`/nền **5,19:1**, chữ phụ `#757575`/trắng **4,61:1**. Đây là đối chiếu các cặp màu chính, không phải chứng nhận accessibility toàn ứng dụng.

Tại thời điểm kiểm tra có **5 giải công khai** và **0 trận live** từ API. Trang chủ hiển thị ba giải nổi bật lấy từ dữ liệu thật; lịch hiển thị chưa có lịch công khai, BXH giải mặc định hiển thị chưa công bố chia bảng. Tên chứa “DEMO” hoặc “Bộ dữ liệu” là tên đã có trên hệ thống, không được thay thế hoặc đổi tên để chụp ảnh.

## Ảnh sau triển khai

Ảnh chụp trực tiếp từ bản Docker bằng Chrome, desktop 1440px và mobile 390px. Đã xem lại cả bốn ảnh để kiểm tra bố cục, chữ và phạm vi trang.

- [Trang chủ — desktop](../ui-ux/prompt-1/home-desktop.png)
- [Trang chủ — mobile](../ui-ux/prompt-1/home-mobile.png)
- [Giải đấu — desktop](../ui-ux/prompt-1/tournaments-desktop.png)
- [Giải đấu — mobile](../ui-ux/prompt-1/tournaments-mobile.png)

## Giới hạn nghiệm thu

- Dữ liệu hiện có chưa có trận đã công bố/đang diễn ra hoặc kết quả chính thức để nghiệm thu populated rows, tỷ số realtime và số liệu BXH. Không tạo/seed dữ liệu để lấp chỗ trống.
- Kiểm tra trực tiếp dùng phiên khách. Không đăng nhập từng actor hoặc thao tác tài khoản/SMTP; kiểm tra hồi quy có sẵn và đối chiếu scope CSS không thay thế nghiệm thu end-to-end của sáu role đăng nhập.
- Vite vẫn cảnh báo bundle JS lớn hơn 500 kB; tối ưu chia bundle không thuộc đợt chỉnh khung công khai này.

Dừng ở Prompt 1 để người dùng duyệt giao diện. Chưa thực hiện các prompt/actor tiếp theo.
