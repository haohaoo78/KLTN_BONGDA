# Hướng dẫn vẽ sơ đồ tuần tự Sân Cỏ

Đối chiếu với 32 use case ở mục 3.5. Các sơ đồ dùng tên màn hình và thao tác để đưa vào báo cáo; tên bảng giúp giải thích dữ liệu, không bắt buộc chép tất cả mã API lên hình. Hình mục lục bị cắt đuôi một số tên, nên các mục đó được ghi theo nội dung màn hình tương ứng.

## Nên đưa sơ đồ nào vào chương chính?

Nếu được phép gộp các use case liền nhau, chọn **12 sơ đồ nghiệp vụ** sau. Một hình gộp có thể dùng khung **ref** trỏ sang sơ đồ chi tiết, không cần dồn tất cả thao tác vào một hình.

| Hình đề xuất | Mục 3.5 | Điều nên làm rõ |
|---|---|---|
| 1. Đăng nhập | 01 | Kiểm tra tài khoản, tạo phiên, điều hướng theo vai trò. |
| 2. Mời và phản hồi lời mời | 10–11 | Mời theo lô; lưu lời mời khác với gửi được thông báo; đồng ý khác với được BTC duyệt. |
| 3. Nộp hồ sơ tham gia giải | 15 | Chỉ dùng lời mời đã xác nhận; chờ duyệt hoặc chờ suất. |
| 4. BTC xét duyệt hồ sơ | 18 | Duyệt, từ chối, yêu cầu bổ sung; vòng lặp tối đa 3 lần nộp bổ sung thành công. |
| 5. Chia bảng/bốc thăm | 19 | Danh sách đã khóa, bản nháp, xác nhận và công bố. |
| 6. Lập lịch thi đấu | 20 | Lịch nháp, kiểm tra xung đột, công bố. |
| 7. Phân công trọng tài | 21 | Gợi ý không phải quyết định; chỉ phân công đã công bố mới có hiệu lực. |
| 8. Gửi và duyệt đội hình trận | 23–24 | Đội trưởng gửi; trọng tài được phân công duyệt hoặc yêu cầu sửa. |
| 9. Điều hành trận và ghi sự kiện | 25 | Quyền thao tác, đồng hồ, sự kiện; chưa đồng nhất với công bố kết quả. |
| 10. Lập, xác nhận và duyệt biên bản | 26–28 | Trọng tài xác nhận cuối; BTC xử lý biên bản thuộc diện xem xét. |
| 11. Khiếu nại và giải quyết | 29–30 | Hạn gửi, bổ sung, quyết định, kháng nghị sau quyết định. |
| 12. Kết thúc giải | 32 | Kiểm tra điều kiện, BTC xác nhận, đồng bộ trạng thái hoàn tất. |

Nếu thầy/cô yêu cầu **mỗi use case một hình**, dùng một sơ đồ riêng cho từng mục ở dưới. Nên để các màn chỉ xem dữ liệu ở phụ lục hoặc chọn mục 06 làm mẫu. Mục 03, 08, 09 và 31 có thể đưa vào chương chính nếu đề tài nhấn mạnh xác minh tài khoản, cấu hình giải hoặc kỷ luật.

## Cách vẽ và đọc mũi tên

- Từ trái qua phải đặt **Actor → Giao diện → Dịch vụ xử lý → CSDL**. Khi có hai dịch vụ, vẽ mỗi dịch vụ đọc/ghi **CSDL do nó quản lý**. API Gateway chuyển tiếp và kiểm tra phiên, có thể lược bỏ khỏi phần lớn hình để dễ đọc.
- Mũi tên liền là yêu cầu; mũi tên nét đứt là trả kết quả. **alt / else** dùng khi chỉ một nhánh được chọn; **opt** cho thao tác tùy điều kiện; **loop** cho lần thử, thao tác lặp hoặc mỗi phần tử; **par** chỉ dùng khi các yêu cầu độc lập có thể chạy song song.
- CSDL trong hình ghi tên ngắn: **Auth** dùng `sfl_auth`, `sfl_user` và Redis cho phiên; **Organization** dùng `sfl_team`; **Tournament** dùng `sfl_tournament`; **Match** dùng `sfl_match`, `sfl_scheduling`, `sfl_discipline`; **Notification** dùng `sfl_notification`. Nếu chỉ ghi “CSDL Kỷ luật” thì đó vẫn là dữ liệu do Match quản lý, không phải một backend độc lập.
- Khi vẽ Word/draw.io: chép khối Mermaid của từng mục vào công cụ có hỗ trợ, hoặc dựng lại bằng lifeline và khung `alt`, `opt`, `loop`. Đặt tên hình theo mã mục, ví dụ **Hình 3.x. Sơ đồ tuần tự xét duyệt hồ sơ đội**. Các cụm “đọc lịch”, “kiểm tra quyền” có thể gom thành một mũi tên khi không phải nội dung cần bảo vệ.
- Giữ đúng ba mốc tách biệt: **lời mời được đồng ý → hồ sơ đội được duyệt → đội hình của trận được duyệt**. Bảng xếp hạng được xử lý khi kết quả đủ điều kiện chính thức, không phải khi người xem mở bảng.

## Hướng dẫn từng use case

### 3.5.1 Đăng nhập

**Mở màn hình:** Trang **Đăng nhập**. Actor: người dùng.

**Dữ liệu đọc/ghi:** `users`, vai trò, phiên Redis; dữ liệu refresh thuộc Auth.

```mermaid
sequenceDiagram
actor U as Người dùng
participant W as Giao diện
participant S as Auth
participant D as CSDL tài khoản
participant R as Redis
U->>W: Nhập email, mật khẩu và bấm Đăng nhập
W->>S: Gửi thông tin đăng nhập
S->>D: Tìm tài khoản, trạng thái và vai trò
D-->>S: Hồ sơ tài khoản
S->>S: So khớp mật khẩu đã băm và kiểm tra điều kiện
alt Sai thông tin, chưa xác minh hoặc không được đăng nhập
  S-->>W: Từ chối, không tạo phiên
  W-->>U: Hiển thị phản hồi phù hợp
else Hợp lệ
  S->>R: Tạo phiên đăng nhập
  S-->>W: Trả phiên và thông tin người dùng
  W-->>U: Mở màn hình theo quyền
end
```

### 3.5.2 Đăng xuất

**Mở màn hình:** Menu tài khoản → **Đăng xuất**.

**Dữ liệu đọc/ghi:** Phiên Redis và refresh token. Không xóa tài khoản.

```mermaid
sequenceDiagram
actor U as Người dùng
participant W as Giao diện
participant S as Auth
participant R as Kho phiên Auth
U->>W: Bấm Đăng xuất
W->>S: Gửi yêu cầu đăng xuất kèm phiên hiện tại
alt Phiên hoặc refresh token còn tồn tại
  S->>R: Hủy thông tin phiên tương ứng
else Phiên đã hết hiệu lực
  S->>S: Không tạo phiên mới
end
S-->>W: Trả kết quả và xóa cookie liên quan
W-->>U: Rời khu vực cần đăng nhập
```

### 3.5.3 Đăng ký tài khoản

**Mở màn hình:** Trang **Đăng ký**, sau đó bấm liên kết trong email.

**Dữ liệu đọc/ghi:** `users`, `email_verifications`; Notification gửi email xác minh. Không đồng nhất với đăng ký tham gia giải.

```mermaid
sequenceDiagram
actor U as Người đăng ký
participant W as Giao diện
participant S as Auth
participant D as CSDL Auth
participant N as Notification
U->>W: Nhập thông tin và bấm Đăng ký
W->>S: Gửi hồ sơ đăng ký
S->>D: Kiểm tra tài khoản đã tồn tại
alt Dữ liệu sai hoặc email bị trùng
  S-->>W: Trả lỗi, không tạo tài khoản mới
else Hợp lệ
  S->>D: Lưu tài khoản chưa xác minh và yêu cầu xác minh
  S->>N: Yêu cầu gửi email xác minh
  S-->>W: Hướng dẫn kiểm tra email hoặc xử lý lỗi gửi
  U->>W: Mở liên kết xác minh
  W->>S: Gửi mã xác minh
  alt Mã hợp lệ và còn hạn
    S->>D: Ghi nhận đã xác minh, vô hiệu mã đã dùng
    S-->>W: Xác minh thành công
  else Mã không hợp lệ hoặc hết hạn
    S-->>W: Báo lỗi và hướng dẫn gửi lại nếu được phép
  end
end
```

### 3.5.4 Xem thông tin giải

**Mở màn hình:** **Giải đấu** → chọn giải.

**Dữ liệu đọc/ghi:** `tournaments`, kỳ đăng ký, điều lệ đã công bố. Không ghi dữ liệu.

```mermaid
sequenceDiagram
actor U as Người xem
participant W as Giao diện
participant S as Tournament
participant D as CSDL Tournament
U->>W: Mở Giải đấu và chọn một giải
W->>S: Yêu cầu chi tiết giải và thông tin được phép xem
S->>D: Đọc giải, kỳ đăng ký và điều lệ
D-->>S: Trả dữ liệu hiện có
alt Giải không tồn tại hoặc không có quyền xem
  S-->>W: Trả lỗi phù hợp
else Được phép xem
  S-->>W: Trả thông tin giải
  W-->>U: Hiển thị thể thức, trạng thái, thời gian và điều lệ có sẵn
end
```

### 3.5.5 Xem lịch và kết quả

**Mở màn hình:** **Lịch & kết quả** → chọn giải, ngày hoặc trạng thái.

**Dữ liệu đọc/ghi:** `matches`, `match_results`, `schedules`. Lịch nháp không phải lịch công khai.

```mermaid
sequenceDiagram
actor U as Người xem
participant W as Giao diện
participant S as Match
participant D as CSDL Match và Lịch
U->>W: Chọn bộ lọc lịch và kết quả
W->>S: Yêu cầu dữ liệu được công bố
S->>D: Đọc trận, lịch chính thức và kết quả có thể công khai
D-->>S: Trả danh sách phù hợp
alt Có dữ liệu
  S-->>W: Trả danh sách và trạng thái từng trận
  W-->>U: Hiển thị giờ, sân hoặc tỷ số đã có
else Chưa có dữ liệu công khai
  W-->>U: Hiển thị trạng thái trống, không hiện lịch nháp
end
```

### 3.5.6 Xem bảng xếp hạng

**Mở màn hình:** **Bảng xếp hạng** hoặc tab xếp hạng trong chi tiết giải.

**Dữ liệu đọc/ghi:** `standings` hoặc dữ liệu xếp hạng theo giai đoạn đã công bố; không cập nhật điểm khi mở trang.

```mermaid
sequenceDiagram
actor U as Người xem
participant W as Giao diện
participant S as Match
participant D as CSDL Match
U->>W: Chọn giải hoặc bảng đấu
W->>S: Yêu cầu bảng xếp hạng
S->>D: Đọc xếp hạng khả dụng và phạm vi công bố
D-->>S: Trả thứ hạng, điểm và số liệu
alt Bảng đã có dữ liệu được phép xem
  S-->>W: Trả xếp hạng và thông tin giai đoạn
  W-->>U: Hiển thị thứ hạng, điểm và hiệu số
else Chưa có xếp hạng công khai
  W-->>U: Báo chưa có dữ liệu
end
```

### 3.5.7 Xem đội bóng

**Mở màn hình:** **Đội bóng** → tìm, lọc và chọn đội.

**Dữ liệu đọc/ghi:** `teams`, `institutions` và thông tin công khai liên quan. Không đưa trường riêng tư lên sơ đồ công khai.

```mermaid
sequenceDiagram
actor U as Người xem
participant W as Giao diện
participant S as Organization
participant D as CSDL Organization
U->>W: Mở danh sách đội và chọn đội muốn xem
W->>S: Yêu cầu hồ sơ đội công khai
S->>D: Đọc thông tin đội và trường liên kết
D-->>S: Trả thông tin trong phạm vi công khai
alt Đội có hồ sơ công khai
  S-->>W: Trả hồ sơ đã lọc dữ liệu riêng tư
  W-->>U: Hiển thị chi tiết đội
else Không tìm thấy hoặc không công khai
  W-->>U: Thông báo không có dữ liệu
end
```

### 3.5.8 Tạo giải đấu

**Mở màn hình:** Khu vực BTC → **Tạo giải đấu**.

**Dữ liệu đọc/ghi:** `tournaments`, `registration_periods`, `tournament_rules`; phạm vi trường và tiêu chí xếp hạng khi cấu hình.

```mermaid
sequenceDiagram
actor U as BTC
participant W as Giao diện
participant S as Tournament
participant D as CSDL Tournament
U->>W: Nhập tên, phạm vi, thể thức, thời gian và giới hạn
U->>W: Bấm tạo giải
W->>S: Gửi thông tin giải
S->>S: Kiểm tra quyền và tính hợp lệ của cấu hình
alt Sai quyền, thời gian hoặc giới hạn không hợp lệ
  S-->>W: Trả lỗi, không tạo giải
else Hợp lệ
  S->>D: Lưu hồ sơ giải, kỳ đăng ký và điều lệ khởi tạo
  D-->>S: Trả mã và trạng thái giải
  S-->>W: Trả giải mới
  W-->>U: Mở chi tiết giải ở trạng thái Nháp
end
```

### 3.5.9 Cấu hình giải

**Mở màn hình:** BTC mở giải đã tạo → mục cấu hình/điều lệ → **Lưu**; công bố khi cần.

**Dữ liệu đọc/ghi:** `tournaments`, `tournament_rules`, `regulation_versions` và cấu hình điều lệ vận hành tương ứng. Lưu và công bố không phải cùng một bước.

```mermaid
sequenceDiagram
actor U as BTC
participant W as Giao diện
participant S as Tournament
participant D as CSDL Tournament
U->>W: Mở cấu hình giải được phân công
W->>S: Tải cấu hình và điều lệ hiện tại
S->>D: Đọc dữ liệu giải và phiên bản điều lệ
U->>W: Chỉnh thông tin hoặc quy định rồi bấm Lưu
W->>S: Gửi nội dung sửa
alt Sai quyền, dữ liệu sai hoặc giai đoạn đã khóa mục sửa
  S-->>W: Từ chối và trả lý do
else Hợp lệ
  S->>D: Lưu cấu hình được phép hoặc phiên bản điều lệ
  S-->>W: Trả phiên bản đã lưu
  opt BTC công bố phiên bản điều lệ
    U->>W: Bấm Công bố
    W->>S: Gửi yêu cầu công bố
    S->>D: Kiểm tra và ghi nhận phiên bản có hiệu lực
    S-->>W: Trả trạng thái công bố
  end
end
```

### 3.5.10 Lập và gửi lời mời cầu thủ dự giải

**Mở màn hình:** Đội trưởng mở hồ sơ dự giải → **Chọn cầu thủ** → **Gửi lời mời**.

**Dữ liệu đọc/ghi:** `players`, `tournament_player_invitations`, `organization_notification_outbox`; Tournament kiểm tra xung đột quyền tham gia.

```mermaid
sequenceDiagram
actor U as Đội trưởng
participant W as Giao diện
participant S as Organization
participant T as Tournament
participant D as CSDL Organization
U->>W: Chọn đội, giải và mở tab Chọn cầu thủ
W->>S: Tải cầu thủ đủ điều kiện và lời mời đã có
S->>D: Đọc thành viên và lời mời hiện hành
U->>W: Chọn cầu thủ, vị trí, vai trò, số áo, bấm Gửi lời mời
W->>S: Gửi lô lời mời
S->>D: Kiểm tra đội trưởng, thành viên, lời mời trùng
S->>T: Kiểm tra thời gian giải và xung đột tham gia
alt Lô không hợp lệ
  S-->>W: Từ chối cả lô, nêu lỗi
else Lô hợp lệ
  S->>D: Lưu một lời mời chờ xác nhận cho mỗi cầu thủ trong cùng giao dịch
  S->>D: Thử đưa thông báo vào hàng chờ
  alt Xếp thông báo được
    S-->>W: Lời mời đã lưu, thông báo đang chờ gửi
  else Không xếp được thông báo
    S-->>W: Lời mời đã lưu, không cần tạo lại
  end
  W-->>U: Mở tab Lời mời để theo dõi
end
```

**Khi vẽ:** Luồng thông thường là mời thành viên đang thuộc đội. Nếu vẽ thêm nhánh sau khóa danh sách, ghi rõ chỉ xét một cầu thủ ngoại lệ trước giờ bắt đầu vòng cuối vòng bảng; lời mời không thay cho quyết định chấp thuận của BTC.

### 3.5.11 Xác nhận lời mời tham gia giải

**Mở màn hình:** Cầu thủ vào **Lời mời** → **Đồng ý** hoặc **Từ chối**.

**Dữ liệu đọc/ghi:** `tournament_player_invitations`; quyền tham gia theo thời gian ở Tournament; thông báo cho đội trưởng khi được đưa vào hàng chờ.

```mermaid
sequenceDiagram
actor U as Cầu thủ
participant W as Giao diện
participant S as Organization
participant T as Tournament
participant D as CSDL Organization
U->>W: Mở lời mời và chọn Đồng ý hoặc Từ chối
W->>S: Gửi phản hồi
S->>D: Đọc lời mời và kiểm tra đúng người nhận, còn hạn
alt Sai người nhận, lời mời hết hạn hoặc không còn chờ
  S-->>W: Từ chối phản hồi
else Chọn Từ chối
  S->>D: Lưu trạng thái đã từ chối
  S-->>W: Trả trạng thái mới
else Chọn Đồng ý
  S->>T: Kiểm tra lịch trùng và ghi nhận quyền tham gia
  alt Có xung đột
    S-->>W: Không chấp nhận lời mời
  else Đủ điều kiện
    S->>D: Lưu đã đồng ý, xử lý lời mời xung đột nếu có
    S-->>W: Trả trạng thái đã xác nhận lời mời
  end
end
Note over W,S: Đồng ý lời mời không đồng nghĩa hồ sơ đội đã được BTC duyệt
```

### 3.5.12 Xem giải đấu của tôi

**Mở màn hình:** Cầu thủ vào khu vực **Giải đấu** của mình.

**Dữ liệu đọc/ghi:** Lời mời và quan hệ cầu thủ, đội, giải trong Organization; tên và trạng thái giải từ Tournament.

```mermaid
sequenceDiagram
actor U as Cầu thủ
participant W as Giao diện
participant S as Organization
participant T as Tournament
participant D as CSDL Organization
U->>W: Mở Giải đấu của tôi
W->>S: Yêu cầu dữ liệu tham gia của tài khoản hiện tại
S->>D: Đọc lời mời và thông tin đội liên quan
D-->>S: Trả các giải liên quan và trạng thái tham gia
S-->>W: Trả dữ liệu cá nhân có quyền xem
opt Cần bổ sung thông tin giải
  W->>T: Đọc tên, thời gian và trạng thái giải
  T-->>W: Trả các thông tin được phép hiển thị
end
alt Có dữ liệu
  W-->>U: Hiển thị danh sách và trạng thái
else Chưa tham gia hoặc chưa có lời mời
  W-->>U: Hiển thị trạng thái trống
end
```

### 3.5.13 Xem lịch thi đấu của tôi

**Mở màn hình:** Cầu thủ chọn giải hoặc mở lịch ở khu vực cá nhân.

**Dữ liệu đọc/ghi:** Lời mời/đội tham gia từ Organization; `matches` và `schedules` đã công bố từ Match. Lịch của đội không đồng nghĩa cá nhân có suất ra sân.

```mermaid
sequenceDiagram
actor U as Cầu thủ
participant W as Giao diện
participant O as Organization
participant S as Match
participant D as CSDL Match và Lịch
U->>W: Mở lịch cá nhân và chọn giải
W->>O: Xác định đội và giải liên quan tới tài khoản
O-->>W: Trả phạm vi đội và giải
W->>S: Tải lịch đã công bố phù hợp phạm vi
S->>D: Đọc các trận và lịch chính thức
S-->>W: Trả lịch hiện có
alt Có trận đã xếp lịch
  W-->>U: Hiển thị đối thủ, giờ và sân
else Chưa công bố hoặc không còn trận
  W-->>U: Báo chưa có lịch phù hợp
end
```

### 3.5.14 Xem thành tích cá nhân

**Mở màn hình:** Hồ sơ cầu thủ → **Xem thành tích cá nhân**, có thể lọc theo giải.

**Dữ liệu đọc/ghi:** Hồ sơ và liên kết định danh từ Organization; trận, đội hình, sự kiện và kết quả chính thức từ Match.

```mermaid
sequenceDiagram
actor U as Người xem
participant W as Giao diện
participant G as API thành tích
participant O as Organization
participant S as Match
U->>W: Bấm Xem thành tích cá nhân và chọn bộ lọc
W->>G: Yêu cầu hồ sơ thành tích cầu thủ
G->>O: Lấy thông tin công khai và mã cầu thủ liên quan
G->>S: Đọc và tổng hợp dữ liệu trận đủ điều kiện
alt Không có hồ sơ hoặc chưa có dữ liệu
  G-->>W: Trả trạng thái không tìm thấy hoặc dữ liệu trống
else Có thành tích
  G-->>W: Trả thống kê và lịch sử theo giải
  W-->>U: Hiển thị số liệu có nguồn xác nhận
end
```

**Khi vẽ:** Không biến thống kê đang thiếu dữ liệu hoặc danh hiệu chưa hỗ trợ thành số 0 mặc định trên sơ đồ.

### 3.5.15 Đăng ký hồ sơ tham gia giải

**Mở màn hình:** Đội trưởng chọn giải, chọn đội → tab **Roster** → **Gửi hồ sơ BTC**.

**Dữ liệu đọc/ghi:** Organization: `teams`, `players`, `tournament_player_invitations`, `team_registrations`, `rosters`, `team_registration_versions`. Tournament: giải, kỳ đăng ký và suất đăng ký.

```mermaid
sequenceDiagram
actor U as Đội trưởng
participant W as Giao diện
participant O as Organization
participant D as CSDL Organization
participant T as Tournament
U->>W: Chọn giải và đội, mở Roster
W->>O: Tải danh sách cầu thủ và trạng thái xác nhận
O->>D: Đọc thành viên và lời mời
U->>W: Kiểm tra danh sách, bấm Gửi hồ sơ BTC
W->>O: Gửi đội, giải và danh sách đã xác nhận
O->>D: Kiểm tra quyền quản lý, hồ sơ trùng và thông tin cầu thủ
O->>T: Kiểm tra hạn, phạm vi trường, điều lệ và chỉ tiêu
alt Đóng đăng ký, trùng hồ sơ hoặc danh sách không đạt
  O-->>W: Báo điều kiện chưa đạt, không nhận hồ sơ hợp lệ
else Hồ sơ hợp lệ
  O->>D: Lưu hồ sơ, danh sách và phiên bản đã nộp
  alt Còn chỉ tiêu
    O-->>W: Hồ sơ Chờ BTC duyệt
  else Giải hoặc trường đã đủ chỉ tiêu
    O-->>W: Hồ sơ Chờ suất
  end
  W-->>U: Hiển thị trạng thái trong Giải đấu của đội
end
```

**Khi vẽ:** Trong điều lệ hiện tại, đếm tổng thủ môn theo vị trí, gồm cả dự bị, và kiểm tra riêng đúng một thủ môn bắt chính. Không vẽ thủ môn dự bị là bắt buộc cho mọi giải.

### 3.5.16 Xem giải đấu của đội

**Mở màn hình:** Đội trưởng → **Giải đấu của đội** → lọc đội, giải hoặc trạng thái.

**Dữ liệu đọc/ghi:** `team_registrations`, `rosters`, lịch sử và yêu cầu đổi danh sách nếu mở chi tiết; dữ liệu giải từ Tournament.

```mermaid
sequenceDiagram
actor U as Đội trưởng
participant W as Giao diện
participant O as Organization
participant T as Tournament
participant D as CSDL Organization
U->>W: Mở Giải đấu của đội và chọn bộ lọc
W->>O: Yêu cầu hồ sơ theo phạm vi đội được quản lý
O->>D: Đọc các hồ sơ và trạng thái xét duyệt
O-->>W: Trả danh sách hồ sơ
W->>T: Bổ sung thông tin các giải liên quan
alt Có hồ sơ phù hợp
  W-->>U: Hiển thị danh sách và hành động được phép
  opt Mở chi tiết một hồ sơ
    W->>O: Tải danh sách dự giải hoặc lịch sử hồ sơ
    O-->>W: Trả chi tiết sẵn có
  end
else Không có hồ sơ
  W-->>U: Hiển thị trạng thái trống
end
```

### 3.5.17 Xem lịch của đội

**Mở màn hình:** Đội trưởng → **Giải đấu của đội** → chọn đội/giải → **Lịch đội tôi** hoặc khu vực lịch.

**Dữ liệu đọc/ghi:** Thông tin đội và hồ sơ từ Organization; `matches`, `schedules`, kết quả đã công bố từ Match.

```mermaid
sequenceDiagram
actor U as Đội trưởng
participant W as Giao diện
participant O as Organization
participant S as Match
participant D as CSDL Match và Lịch
U->>W: Chọn đội và giải muốn xem lịch
W->>O: Lấy phạm vi đội và hồ sơ tham gia
O-->>W: Trả đội đã chọn và ngữ cảnh giải
W->>S: Yêu cầu lịch và kết quả của đội tại giải
S->>D: Đọc các trận có đội tham gia và dữ liệu công bố
alt Có lịch
  S-->>W: Trả lịch và kết quả có sẵn
  W-->>U: Hiển thị các trận của đội
else Chưa có lịch hoặc không có trận phù hợp
  W-->>U: Báo trạng thái trống
end
```

### 3.5.18 Xét duyệt hồ sơ đội

**Mở màn hình:** BTC → **Bước 2: xét duyệt hồ sơ** → mở hồ sơ → chọn quyết định.

**Dữ liệu đọc/ghi:** `team_registrations`, `rosters`, `team_registration_versions`, hàng chờ quyết định; Tournament đồng bộ chỉ tiêu/trạng thái đăng ký.

```mermaid
sequenceDiagram
actor B as BTC
actor C as Đội trưởng
participant W as Giao diện theo vai trò
participant O as Organization
participant D as CSDL Organization
participant T as Tournament
B->>W: Mở hồ sơ đang đến lượt xét
W->>O: Tải phiên bản hồ sơ, roster và lịch sử
O->>D: Đọc hồ sơ hiện hành
loop Khi BTC yêu cầu bổ sung, còn lượt và còn hạn
  B->>W: Nhập nội dung chung hoặc lý do theo cầu thủ, đặt hạn rồi xác nhận
  W->>O: Gửi yêu cầu kèm phiên bản đang xem
  O->>D: Lưu Cần bổ sung và ghi lịch sử
  C->>W: Mở phản hồi, chỉnh hồ sơ và bấm Gửi hồ sơ bổ sung
  W->>O: Nộp lại cùng hồ sơ đăng ký
  alt Nộp hợp lệ, còn hạn
    O->>D: Lưu phiên bản mới, tính một lượt, trả hồ sơ về chờ xét
  else Chưa đạt kiểm tra hoặc gửi lỗi
    O-->>W: Báo lỗi, không tính lượt
  end
end
alt BTC duyệt hồ sơ hợp lệ
  B->>W: Xác nhận duyệt
  W->>O: Gửi quyết định
  O->>T: Kiểm tra và đồng bộ suất theo nghiệp vụ
  O->>D: Lưu quyết định và lịch sử
else BTC từ chối hoặc chọn trả bổ sung sau lượt ba
  B->>W: Nhập lý do và xác nhận quyết định
  W->>O: Gửi quyết định
  O->>D: Lưu lý do từ chối, không mở lượt thứ tư
else Hết hạn mà chưa nộp bổ sung
  O->>O: Tiến trình kiểm tra quá hạn
  O->>D: Ghi quyết định từ chối theo luồng quá hạn
end
O-->>W: Trả trạng thái hồ sơ và cập nhật hàng chờ
```

**Khi vẽ:** Duyệt cả hồ sơ đội, không duyệt từng dòng cầu thủ. Có lỗi phiên bản cũ, sai quyền, chưa đến lượt hoặc đang đồng bộ thì báo tải lại, không ghi đè. Lượt thứ ba vẫn được xét duyệt. Lưu nháp, nộp lần đầu, cập nhật chủ động và gửi lỗi không tính vào 3 lượt. Chốt roster là thao tác riêng; tham khảo sơ đồ 18b ở cuối tài liệu cho luồng bổ sung cầu thủ sau khi chốt.

### 3.5.19 Chia bảng, bốc thăm

**Mở màn hình:** BTC → **Bước 3** → chọn phương thức → lưu nháp/xác nhận/công bố.

**Dữ liệu đọc/ghi:** `tournament_roster_lock_snapshots`, `tournament_draw_versions`, `tournament_draw_groups`, `tournament_draw_assignments`; chọn đúng dữ liệu theo thể thức.

```mermaid
sequenceDiagram
actor B as BTC
participant W as Giao diện
participant S as Tournament
participant D as CSDL Tournament
B->>W: Mở Chia bảng và chọn phương thức được hỗ trợ
W->>S: Tải danh sách đội đã khóa và điều lệ
S->>D: Đọc ảnh chụp danh sách, cấu hình thể thức và phương án hiện có
alt Chưa khóa roster hoặc điều kiện thể thức không đạt
  S-->>W: Chặn thao tác và nêu điều kiện còn thiếu
else Đủ điều kiện
  B->>W: Xem trước hoặc thực hiện bốc thăm
  W->>S: Gửi cấu hình phương án
  opt Bốc thăm trực tiếp
    loop Mỗi lượt bốc
      B->>W: Bấm lượt tiếp theo
      W->>S: Yêu cầu công bố kết quả lượt
      S->>D: Ghi tiến độ phiên bốc thăm
    end
  end
  S->>D: Lưu phương án theo phiên bản
  B->>W: Xác nhận và công bố theo phương thức
  W->>S: Gửi yêu cầu công bố
  S->>D: Kiểm tra lại và ghi nhận kết quả chính thức
  S-->>W: Hiển thị kết quả đã công bố
end
```

**Khi vẽ:** Giải loại trực tiếp không có bảng để chia. Đặt alt theo thể thức nếu cần; không đồng nhất phương án đã công bố với lịch ngày giờ đã công bố.

### 3.5.20 Lập lịch thi đấu

**Mở màn hình:** BTC → **Bước 5** → chọn ngày, giờ, sân hoặc xem gợi ý tự động → **Lưu nháp**/**Công bố**.

**Dữ liệu đọc/ghi:** `matches` (sơ đồ đã công bố), `schedules`, sân và tài nguyên xếp lịch. Dữ liệu lịch thuộc Match, không phải bản ghi bốc thăm.

```mermaid
sequenceDiagram
actor B as BTC
participant W as Giao diện
participant S as Match
participant D as CSDL Match và Lịch
B->>W: Mở Lập lịch
W->>S: Tải trận chính thức, tài nguyên và lịch hiện tại
S->>D: Đọc sơ đồ đã công bố, sân và khung giờ
B->>W: Chọn tay hoặc xem phương án tự động
W->>S: Gửi phương án để kiểm tra
S->>D: Đối chiếu xung đột đội, sân, thời gian và điều kiện giải
alt Có xung đột hoặc phương án chưa hợp lệ
  S-->>W: Nêu các điểm cần chỉnh
else Hợp lệ để lưu
  S->>D: Lưu lịch nháp khi BTC xác nhận
  opt BTC bấm Công bố
    W->>S: Gửi yêu cầu công bố
    S->>D: Kiểm tra lại phạm vi và ghi lịch chính thức
    S-->>W: Trả lịch đã công bố
  end
end
```

### 3.5.21 Phân công trọng tài

**Mở màn hình:** BTC → **Bước 6** → chọn trận, vị trí trọng tài → **Lưu** → **Công bố**.

**Dữ liệu đọc/ghi:** Lịch chính thức, đội ngũ và cấu hình trọng tài, `schedule_referee_assignments`, lịch sử và hàng chờ thông báo.

```mermaid
sequenceDiagram
actor B as BTC
participant W as Giao diện
participant S as Match
participant D as CSDL Lịch và Trọng tài
participant N as Notification
B->>W: Chọn trận đã có lịch và mở phân công
W->>S: Tải cấu hình vị trí, lịch và người đủ điều kiện
S->>D: Đọc lịch, đội ngũ và các phân công liên quan
B->>W: Chọn người hoặc xem gợi ý rồi lưu
W->>S: Gửi tổ trọng tài dự kiến
S->>D: Lưu nháp theo phiên bản nếu đủ điều kiện lưu
B->>W: Bấm Công bố
W->>S: Gửi phạm vi cần công bố
alt Thiếu vị trí bắt buộc, trùng lịch hoặc phiên bản đã đổi
  S-->>W: Từ chối công bố và nêu lỗi
else Hợp lệ
  S->>D: Lưu phân công có hiệu lực và lịch sử
  S-->>W: Trả trạng thái đã công bố
  S-)N: Gửi thông báo theo tiến trình nền
end
```

**Khi vẽ:** Nhánh thay thế dùng phiên bản phân công mới và lý do; lưu nháp không cấp quyền tác nghiệp cho trọng tài.

### 3.5.22 Xem lịch phân công trọng tài

**Mở màn hình:** Trọng tài → **Lịch phân công** → lọc hoặc mở trận.

**Dữ liệu đọc/ghi:** Lịch thi đấu, tổ trọng tài đã công bố và phân công đang hiệu lực; có thể bổ sung tên đội, sân và trạng thái trận.

```mermaid
sequenceDiagram
actor U as Trọng tài
participant W as Giao diện trọng tài
participant S as Match
participant D as CSDL Lịch và Trọng tài
U->>W: Mở Lịch phân công
W->>S: Yêu cầu lịch của tôi
S->>D: Đọc phân công đã công bố theo tài khoản
D-->>S: Trả các trận và nhiệm vụ đang hiệu lực
alt Có phân công phù hợp
  S-->>W: Trả trận, giờ, sân và vai trò
  W-->>U: Hiển thị lịch và liên kết chi tiết trận
else Chưa có phân công hoặc đã bị thay
  W-->>U: Không hiện phân công không còn hiệu lực
end
```

### 3.5.23 Gửi đội hình thi đấu

**Mở màn hình:** Đội trưởng mở **trận của đội** → cấu hình đội hình → **Gửi đội hình**.

**Dữ liệu đọc/ghi:** `match_squads` và chi tiết đội hình; đọc roster chính thức qua Organization và kiểm tra án tại Match.

```mermaid
sequenceDiagram
actor C as Đội trưởng
participant W as Giao diện
participant S as Match
participant O as Organization
participant D as CSDL Match và Kỷ luật
C->>W: Chọn trận và mở form đội hình
W->>S: Tải đội hình theo đội và trận
S->>O: Lấy roster chính thức có hiệu lực
S->>D: Đọc trạng thái trận, điều kiện và án liên quan
S-->>W: Trả cầu thủ có thể chọn và các điều kiện
C->>W: Chọn đá chính, dự bị rồi bấm Gửi đội hình
W->>S: Nộp đội hình trận
alt Sai đội, ngoài hạn, cầu thủ không hợp lệ hoặc thiếu cơ cấu
  S-->>W: Báo lỗi, không xác nhận đội hình
else Hợp lệ
  S->>D: Ghi đội hình và phiên bản đã gửi
  S-->>W: Đã gửi, chờ trọng tài kiểm tra
end
```

### 3.5.24 Kiểm tra và duyệt đội hình thi đấu

**Mở màn hình:** Trọng tài mở **Chuẩn bị trận** → kiểm tra cầu thủ → duyệt hoặc yêu cầu chỉnh sửa.

**Dữ liệu đọc/ghi:** `match_squads`, kết quả kiểm tra từng cầu thủ, thông tin chuẩn bị trận và chính sách đã áp dụng. Actor duyệt là trọng tài được phân công, không mặc định là BTC.

```mermaid
sequenceDiagram
actor R as Trọng tài được phân công
actor C as Đội trưởng
participant W as Giao diện theo vai trò
participant S as Match
participant D as CSDL Match
R->>W: Mở đội hình đã gửi và kiểm tra tại sân
W->>S: Tải hồ sơ chuẩn bị và gửi kết quả kiểm tra
S->>D: Ghi nhận kết quả kiểm tra cầu thủ theo trận
R->>W: Chọn duyệt hoặc yêu cầu chỉnh sửa
W->>S: Gửi quyết định cho đội hình hiện hành
alt Không có quyền hoặc phiên bản đội hình đã đổi
  S-->>W: Chặn và yêu cầu tải lại
else Chưa đạt
  S->>D: Lưu yêu cầu chỉnh sửa hoặc vấn đề cần xử lý
  W-->>C: Hiển thị nội dung cần phản hồi/chỉnh sửa
else Đạt yêu cầu
  S->>D: Lưu kết quả kiểm tra và duyệt theo đội
  S-->>W: Cập nhật trạng thái sẵn sàng nếu các điều kiện trận đều đạt
end
```

**Khi vẽ:** Chỉ vẽ BTC xử lý ngoại lệ chuẩn bị trận nếu use case riêng yêu cầu; không vẽ đội trưởng tự duyệt danh sách của mình.

### 3.5.25 Điều hành trận và ghi diễn biến

**Mở màn hình:** Trọng tài → **Tác nghiệp trận** → thao tác đồng hồ hoặc **Ghi sự kiện**.

**Dữ liệu đọc/ghi:** Trạng thái trận, đồng hồ, `match_events`, đội hình đã kiểm tra, phân công chính thức và điều lệ trận.

```mermaid
sequenceDiagram
actor R as Trọng tài
participant W as Màn tác nghiệp
participant S as Match
participant D as CSDL Match và Lịch
R->>W: Mở trận được giao và bấm thao tác đồng hồ
W->>S: Gửi lệnh và phiên bản trạng thái
S->>D: Đọc phân công, trạng thái và điều kiện tác nghiệp
alt Sai quyền, sai giai đoạn hoặc trận chưa sẵn sàng
  S-->>W: Từ chối thao tác và nêu lý do
else Được thao tác
  S->>D: Ghi chuyển trạng thái đồng hồ hợp lệ
  loop Khi phát sinh sự kiện trong trận
    R->>W: Nhập bàn thắng, thẻ hoặc thay người rồi ghi
    W->>S: Gửi sự kiện
    alt Sự kiện hợp lệ
      S->>D: Ghi diễn biến và cập nhật dữ liệu trận liên quan
      S-->>W: Trả diễn biến mới
    else Sai dữ liệu hoặc thao tác không còn hợp lệ
      S-->>W: Báo lỗi, không ghi sự kiện
    end
  end
  R->>W: Kết thúc trận theo điều kiện đồng hồ
end
```

**Khi vẽ:** Kết thúc điều hành không phải bước BTC kết thúc giải. Đưa chốt biên bản và kết quả chính thức sang mục 26–28.

### 3.5.26 Lập biên bản trận đấu

**Mở màn hình:** Trọng tài được quyền lập biên bản → mở trận đã kết thúc → **Nộp biên bản**.

**Dữ liệu đọc/ghi:** `match_reports`, phiên bản nội dung, `match_events`, trạng thái trận, cấu hình quyền trong tổ trọng tài.

```mermaid
sequenceDiagram
actor R as Trọng tài lập biên bản
participant W as Giao diện trọng tài
participant S as Match
participant D as CSDL Match
R->>W: Mở Biên bản của trận đã kết thúc
W->>S: Tải diễn biến, tỷ số và biên bản nếu có
S->>D: Đọc dữ liệu trận và quyền của người được phân công
R->>W: Kiểm tra nội dung rồi bấm Nộp biên bản
W->>S: Gửi biên bản theo phiên bản
alt Chưa đủ điều kiện nộp hoặc sai quyền
  S-->>W: Báo lỗi và giữ biên bản hiện hành
else Nộp hợp lệ
  S->>D: Lưu biên bản và phiên bản đã nộp
  alt Biên bản ngoại lệ thuộc diện BTC xem xét
    S-->>W: Trả trạng thái chờ BTC xử lý
  else Biên bản thông thường
    S-->>W: Trả kết quả theo quyền xác nhận của người nộp
  end
end
```

**Khi vẽ:** Nếu người nộp có thẩm quyền xác nhận cuối, một số biên bản thông thường có thể được chốt ngay khi nộp. Không vẽ mọi biên bản đều chờ BTC.

### 3.5.27 Xác nhận biên bản

**Mở màn hình:** Trọng tài có thẩm quyền xác nhận cuối mở biên bản → **Xác nhận** hoặc **Yêu cầu sửa**.

**Dữ liệu đọc/ghi:** `match_reports`, `match_results`, `matches`, `standings` và dữ liệu tính lại liên quan.

```mermaid
sequenceDiagram
actor R as Trọng tài có quyền xác nhận cuối
participant W as Giao diện trọng tài
participant S as Match
participant D as CSDL Match
R->>W: Mở phiên bản biên bản đã nộp
W->>S: Tải biên bản và kiểm tra quyền xác nhận cuối
S->>D: Đọc trạng thái trận, biên bản và phiên bản
R->>W: Xác nhận hoặc yêu cầu sửa
W->>S: Gửi quyết định và phiên bản đang xem
alt Sai quyền, phiên bản đã đổi hoặc trận chưa đủ điều kiện
  S-->>W: Từ chối, không thay đổi kết quả
else Yêu cầu sửa
  S->>D: Ghi phản hồi trên biên bản
  S-->>W: Trả trạng thái cần sửa
else Xác nhận biên bản đủ điều kiện
  S->>D: Chốt biên bản, công nhận kết quả và tính lại bảng xếp hạng trong cùng giao dịch
  opt Trận thuộc nhánh loại trực tiếp
    S->>D: Cập nhật đội thắng vào nhánh tương ứng
  end
  S-->>W: Trả trạng thái đã xác nhận
end
```

**Khi vẽ:** Đây là một vị trí đặt mũi tên cập nhật bảng xếp hạng. Với biên bản ngoại lệ, chỉ ghi cập nhật khi kết quả thực sự được chính thức hóa theo luồng tương ứng.

### 3.5.28 Duyệt biên bản thuộc diện BTC xem xét

**Mở màn hình:** BTC → **Bước 7 / Biên bản & kết quả** → mở hồ sơ cần xem xét → ra quyết định.

**Dữ liệu đọc/ghi:** `match_reports`, `match_report_reviews`, `match_results`, `matches` và bảng xếp hạng khi công nhận kết quả.

```mermaid
sequenceDiagram
actor B as BTC
participant W as Giao diện BTC
participant S as Match
participant D as CSDL Match
B->>W: Mở biên bản thuộc diện cần BTC xem xét
W->>S: Tải hồ sơ, kết quả và căn cứ
S->>D: Đọc biên bản và phiên bản hiện hành
B->>W: Chọn quyết định, nhập phản hồi khi cần
W->>S: Gửi quyết định xét biên bản
alt Sai quyền, biên bản đã đổi hoặc không đủ điều kiện
  S-->>W: Từ chối và yêu cầu kiểm tra lại
else Yêu cầu chỉnh sửa hoặc không chấp thuận
  S->>D: Lưu quyết định và phản hồi theo trạng thái được phép
  S-->>W: Trả trạng thái cần xử lý tiếp hoặc kết thúc xét
else Chấp thuận
  S->>D: Lưu duyệt, công nhận kết quả và tính lại bảng xếp hạng trong cùng giao dịch
  S-->>W: Tải lại biên bản và kết quả liên quan
end
```

**Khi vẽ:** Không vẽ BTC duyệt lại mọi biên bản đã được trọng tài xác nhận theo luồng thông thường.

### 3.5.29 Gửi khiếu nại

**Mở màn hình:** Đội trưởng mở trận liên quan → **Khiếu nại** → nhập nội dung và minh chứng nếu có → **Gửi**.

**Dữ liệu đọc/ghi:** `matches`, kết quả và điều lệ áp dụng để tính hạn; `complaints` lưu hồ sơ kèm căn cứ thời hạn.

```mermaid
sequenceDiagram
actor C as Đội trưởng
participant W as Giao diện
participant S as Match
participant M as CSDL Trận đấu
participant D as CSDL Kỷ luật
C->>W: Chọn trận và mở form khiếu nại
W->>S: Tải thông tin trận và điều kiện khiếu nại
S->>M: Đọc trận, dữ liệu xác định mốc thời hạn
C->>W: Chọn loại, nhập nội dung và minh chứng rồi bấm Gửi
W->>S: Gửi khiếu nại
S->>S: Kiểm tra phạm vi đội, nội dung và hạn theo điều lệ
alt Sai phạm vi, nội dung thiếu hoặc hết hạn
  S-->>W: Trả lỗi, không tiếp nhận hồ sơ
else Hợp lệ
  S->>D: Lưu khiếu nại và thông tin thời hạn
  S-->>W: Trả hồ sơ chờ BTC xử lý
  W-->>C: Hiển thị trạng thái để theo dõi
end
```

### 3.5.30 Giải quyết khiếu nại và xử lý kháng nghị

**Mở màn hình:** BTC → **Bước 7 / Hồ sơ cần xử lý** → mở khiếu nại. Khi có quyết định, người gửi có thể chọn **Kháng nghị** nếu đủ điều kiện.

**Dữ liệu đọc/ghi:** `complaints`, `complaint_appeals`, hồ sơ bổ sung và lịch sử; dữ liệu kết quả/kỷ luật chỉ đổi nếu có biện pháp hoặc quyết định tương ứng.

```mermaid
sequenceDiagram
actor B as BTC
actor C as Người gửi khiếu nại
participant W as Giao diện theo vai trò
participant S as Match
participant D as CSDL Kỷ luật
B->>W: Mở khiếu nại cần xử lý
W->>S: Tải nội dung, phiên bản và minh chứng
S->>D: Đọc hồ sơ hiện hành
loop Khi BTC cần thêm thông tin trước khi ra quyết định
  B->>W: Nhập nội dung yêu cầu bổ sung
  W->>S: Gửi yêu cầu bổ sung
  S->>D: Lưu trạng thái Cần bổ sung và phản hồi
  C->>W: Nhập nội dung bổ sung và gửi lại
  W->>S: Gửi bổ sung cho cùng khiếu nại
  S->>D: Kiểm tra và lưu nội dung, BTC xét lại
end
B->>W: Chọn chấp nhận hoặc bác, nhập lý do và căn cứ
W->>S: Gửi quyết định
S->>D: Lưu quyết định
S-->>W: Hiển thị kết luận cho người gửi
opt Có quyết định, người gửi không đồng ý và còn hạn
  C->>W: Bấm Kháng nghị, nhập lý do và minh chứng
  W->>S: Nộp kháng nghị cho khiếu nại gốc
  alt Đúng người gửi ban đầu, còn hạn và chưa có kháng nghị
    S->>D: Lưu hồ sơ kháng nghị riêng gắn với khiếu nại
    B->>W: Mở hồ sơ kháng nghị và ra quyết định
    W->>S: Gửi chấp nhận hoặc bác kháng nghị, kèm lý do
    S->>D: Lưu kết quả xem xét lại
  else Không đủ điều kiện
    S-->>W: Từ chối tiếp nhận kháng nghị
  end
end
```

**Khi vẽ:** Giới hạn ba lượt là của **bổ sung hồ sơ đăng ký đội** ở mục 18, không áp sang khiếu nại. Kháng nghị không tạo khiếu nại mới; mỗi khiếu nại chỉ có tối đa một kháng nghị. Nếu báo cáo có đặc tả kháng nghị riêng, tách khung opt thành hình 30b. Không vẽ chấp nhận khiếu nại tự động sửa tỷ số hay gỡ án; nếu cần, dùng `ref` sang luồng đính chính hoặc quyết định kỷ luật có thẩm quyền.

### 3.5.31 Gỡ án treo giò

**Mở màn hình:** BTC → **Bước 7 / Kỷ luật** → chọn án → **Gỡ theo quyết định** → nhập lý do và xác nhận.

**Dữ liệu đọc/ghi:** `suspensions`, lịch sử xử lý án và điều kiện thi đấu. Không xóa thẻ phạt gốc khi chỉ gỡ án.

```mermaid
sequenceDiagram
actor B as BTC
participant W as Giao diện BTC
participant S as Match
participant D as CSDL Kỷ luật
B->>W: Mở án treo giò và bấm Gỡ theo quyết định
W->>S: Tải án hiện hành và căn cứ
S->>D: Đọc án và trạng thái
B->>W: Nhập lý do rồi xác nhận
W->>S: Gửi yêu cầu gỡ án
alt Sai quyền, thiếu lý do hoặc án không thể gỡ
  S-->>W: Từ chối và nêu lý do
else Hợp lệ
  S->>D: Đánh dấu gỡ án, lưu lý do và lịch sử
  S-->>W: Trả trạng thái mới
  W-->>B: Tải lại danh sách án
end
```

### 3.5.32 Kết thúc giải đấu

**Mở màn hình:** BTC → **Bước 8 / Tổng kết** → xem điều kiện → **Xác nhận kết thúc** khi đủ điều kiện.

**Dữ liệu đọc/ghi:** Tournament lưu trạng thái giải; Match kiểm tra trận/kết quả, khiếu nại, kháng nghị, đính chính và các điều kiện đồng bộ.

```mermaid
sequenceDiagram
actor B as BTC
participant W as Giao diện BTC
participant T as Tournament
participant S as Match
participant M as CSDL Match và Kỷ luật
participant D as CSDL Tournament
B->>W: Mở Tổng kết giải
W->>S: Tải kết quả tổng kết và điều kiện hoàn tất
S->>M: Đọc kết quả, hồ sơ tồn, thời hạn và đồng bộ
S-->>W: Trả tổng kết cùng các điều kiện còn thiếu
alt Còn điều kiện chưa đạt
  W-->>B: Hiển thị hồ sơ hoặc trận cần xử lý, chưa cho hoàn tất
else Có thể kết thúc
  B->>W: Bấm và xác nhận Kết thúc giải
  W->>T: Gửi yêu cầu kết thúc
  T->>S: Yêu cầu kiểm tra lại và chuẩn bị hoàn tất
  alt Phát sinh điều kiện chặn
    S-->>T: Trả lý do chặn, không ghi giải đã kết thúc
    T-->>W: Làm mới các điều kiện
  else Backend xác nhận đủ điều kiện
    T->>D: Ghi trạng thái Đã kết thúc
    T->>S: Chốt đồng bộ hoàn tất
    T-->>W: Trả trạng thái và thông tin chờ đồng bộ nếu có
  end
end
```

**Khi vẽ:** Không vẽ giải tự kết thúc khi chỉ đấu hết trận. Với hồ sơ tồn đọng, liên kết sang đúng hồ sơ Bước 7 thay vì mở một màn chung chung. Nếu còn hạn khiếu nại, hiển thị trận và mốc hết hạn; Bước 8 kiểm tra lại sau khi hồ sơ được xử lý.

## Sơ đồ 18b (tùy chọn) — Bổ sung cầu thủ sau khi khóa danh sách

Không gộp sơ đồ này với vòng lặp **BTC yêu cầu bổ sung hồ sơ** ở mục 18. Một bên là nộp lại hồ sơ chưa duyệt; bên kia là đề nghị ngoại lệ cho hồ sơ đã duyệt và roster đã khóa.

**Mở màn hình:** Đội trưởng → **Giải đấu của đội** → **Yêu cầu bổ sung cầu thủ**. BTC mở yêu cầu thay đổi danh sách để xem nội dung và quyết định.

**Dữ liệu đọc/ghi:** Hồ sơ đã duyệt, danh sách chính thức, lời mời đã xác nhận, yêu cầu thay đổi và lịch sử (Organization); thể thức, lịch vòng bảng và dữ liệu tham gia trận (Tournament/Match).

```mermaid
sequenceDiagram
actor C as Đội trưởng
actor B as BTC
participant W as Giao diện theo vai trò
participant O as Organization
participant D as CSDL Organization
participant M as Tournament và Match
C->>W: Mở danh sách đã khóa
W->>O: Kiểm tra quyền yêu cầu bổ sung
O->>D: Đọc hồ sơ đã duyệt và lời mời đã xác nhận
O->>M: Kiểm tra thể thức, giờ bắt đầu vòng cuối và dữ liệu thi đấu
alt Không có vòng bảng hợp lệ, đã tới hạn hoặc không đủ quyền
  O-->>W: Chỉ cho xem danh sách và lý do, không cho gửi
else Đủ điều kiện tạo yêu cầu
  C->>W: Chọn một cầu thủ, nhập lý do và gửi
  W->>O: Gửi yêu cầu bổ sung
  O->>D: Lưu yêu cầu chờ duyệt, chưa đổi danh sách chính thức
  B->>W: Mở yêu cầu, đối chiếu danh sách và chọn quyết định
  W->>O: Gửi quyết định của BTC
  O->>M: Nếu chấp thuận, kiểm tra lại thời hạn và điều kiện thi đấu
  alt BTC chấp thuận khi vẫn đủ điều kiện
    O->>D: Ghi quyết định và cập nhật danh sách
  else BTC từ chối
    O->>D: Ghi quyết định, giữ nguyên danh sách
  else Không đủ điều kiện tại thời điểm xét
    O-->>W: Chặn duyệt, giữ nguyên danh sách
  end
end
```

**Mốc để ghi trên hình:** Trước giờ bắt đầu **trận sớm nhất của vòng đấu cuối vòng bảng**, không phải trước khi kết thúc vòng. Cầu thủ phải đã xác nhận lời mời; không cho hồi tố vào trận đã diễn ra. Không dùng yêu cầu này để thay thế hoặc xóa cầu thủ đã có.

## Mã nguồn đối chiếu

- [Luồng đăng ký đội, bổ sung hồ sơ và chốt danh sách](./TOURNAMENT_TEAM_REGISTRATION_WORKFLOW.md)
- [Tài khoản và phiên đăng nhập](../services/auth-service/src/routes/authRoutes.ts)
- [Lời mời, đăng ký đội và yêu cầu thay đổi](../services/organization-service/src/routes/teamRoutes.ts)
- [Giải đấu, điều lệ, bốc thăm và kết thúc](../services/tournament-service/src/routes/tournamentRoutes.ts)
- [Lịch thi đấu và phân công trọng tài](../services/match-service/src/scheduling/routes/schedulingRoutes.ts)
- [Đội hình, diễn biến, kết quả và biên bản](../services/match-service/src/routes/matchRoutes.ts)
- [Điểm ghi nhận kết quả chính thức và tính lại bảng xếp hạng](../services/match-service/src/repositories/matchReportRepository.ts)
- [Khiếu nại, kháng nghị và kỷ luật](../services/match-service/src/discipline/routes/disciplineRoutes.ts)

Tài liệu mô tả hành vi theo mã nguồn; không dùng để xác nhận một giải cụ thể đang đủ điều kiện trên dữ liệu chạy thật.
