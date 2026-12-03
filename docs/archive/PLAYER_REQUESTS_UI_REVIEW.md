# Lời mời và yêu cầu cá nhân của Cầu thủ

Ngày cập nhật: 03/12/2026. Phạm vi: các màn hình hiện có trong mục **Lời mời & yêu cầu**. Không thêm route, API, trạng thái nghiệp vụ hoặc quyền xử lý mới.

## Thay đổi

- **Gia nhập/rời đội:** đưa hồ sơ đã gửi ra danh sách chính thay vì giấu lịch sử gia nhập trong modal riêng; có thống kê lọc nhanh, tìm kiếm tên đội/nội dung, lọc loại/trạng thái và phân trang. Chi tiết hiển thị hồ sơ gửi kèm, lời nhắn, lý do quyết định và các mốc API thực tế cung cấp. Không dùng UUID người xử lý làm tên người. Giữ các thao tác chỉnh sửa/gửi lại/thu hồi và kiểm tra backend hiện có. Thu hồi có xác nhận; chỉ đóng chi tiết sau khi API thành công.
- **Lời mời dự giải:** danh sách gọn theo hàng, tìm tên đội/giải, bộ lọc giải/trạng thái, thống kê bấm để lọc. Chi tiết tập trung thông tin đăng ký, hạn phản hồi và tình trạng hiện tại. Phân biệt số áo/vị trí đăng ký giải với đội hình từng trận. Đồng ý/từ chối có bước xác nhận, sau phản hồi tải lại quyền từ backend.
- **Rút khỏi giải:** danh sách này hiển thị các yêu cầu rút thực tế, không lặp lại toàn bộ lời mời đã chấp nhận. Lọc theo trạng thái của yêu cầu rút. Form chọn từ các lời mời được backend cho phép rút và không có yêu cầu đang xử lý, tự điền đội/giải, kiểm tra lý do 5–2000 ký tự. Có màn chi tiết lý do, ngày gửi, quyết định và ghi chú. Không thêm nút hủy một yêu cầu rút giải vì API hiện không cấp thao tác đó.
- Tận dụng sự kiện thông báo hiện có để tải lại trạng thái; không xóa nội dung đang nhập khi refresh. Chỉ mount tab đang hiển thị để tránh modal ẩn chồng lên tab khác. Dùng cơ chế bảo vệ form đang nhập khi đổi nhóm yêu cầu. Lỗi API được giữ trong modal; không bị lần tải lại xóa mất.
- Bố cục trắng/cam, hàng phân cách nhẹ, modal dùng chung, responsive 390px. Vị trí/giới tính/chân thuận của hồ sơ được diễn đạt bằng tiếng Việt. Không suy diễn thêm thời điểm gửi/duyệt mà API không có.

## Tệp chính

- [App.tsx](../../apps/web-client/src/App.tsx)
- [PlayerTeamRequestsPanel.tsx](../../apps/web-client/src/components/PlayerTeamRequestsPanel.tsx)
- [PlayerTournamentInvitationsPanel.tsx](../../apps/web-client/src/components/PlayerTournamentInvitationsPanel.tsx)
- [playerRequestPresentation.tsx](../../apps/web-client/src/components/playerRequestPresentation.tsx)
- [player-requests.css](../../apps/web-client/src/components/player-requests.css)

## Kiểm chứng và giới hạn

- Web Client TypeScript và build đạt. 12 kiểm thử điều hướng/actor workspace hiện có đạt.
- Rebuild/recreate riêng web-client trên Docker; backend và biến môi trường các container giữ nguyên. Không có migration/reset/seed.
- Tài khoản `t01.player08` có một hồ sơ gia nhập được duyệt và bốn lời mời chấp nhận. Kiểm tra danh sách, chi tiết hồ sơ và lý do, tìm kiếm không có kết quả, lọc nhanh, đặt lại, danh sách rút giải trống, chọn đúng các giải còn quyền rút, từ chối lý do toàn khoảng trắng tại input, form rời đội bắt buộc lý do và hủy form.
- Kiểm tra mobile 390px ở lịch sử thành viên và lời mời. Kiểm tra thêm một tài khoản Cầu thủ và màn yêu cầu thành viên bên Đội trưởng để tránh ảnh hưởng component dùng chung. Kết quả cuối và đối chiếu dữ liệu nằm tại [ui.json](../../output/player-requests/ui.json), triển khai tại [web-deploy.json](../../output/player-requests/web-deploy.json).
- Không gửi một yêu cầu rời đội/rút giải thật hoặc đồng ý/từ chối một lời mời thật chỉ để kiểm thử UI. Không thay đổi tư cách tham gia để tạo trạng thái. Các thao tác API ghi tiếp tục dùng endpoint, quyền và nghiệp vụ sẵn có. Chưa coi đây là kiểm thử xuyên suốt gửi mới → đội trưởng duyệt → nhận quyết định cho mọi loại hồ sơ.

Ảnh: [Lời mời desktop](../../output/player-requests/invitations-desktop.png), [Chi tiết yêu cầu gia nhập](../../output/player-requests/membership-detail.png), [Danh sách yêu cầu](../../output/player-requests/membership-desktop.png), [Mobile](../../output/player-requests/membership-mobile.png), [Lỗi tại form rút giải](../../output/player-requests/withdrawal-validation.png).
