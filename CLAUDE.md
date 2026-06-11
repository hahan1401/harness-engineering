# CLAUDE.md — Expense Manager (NestJS)

> Sổ tay vận hành cho AI agent. Giữ file này **ngắn**; chi tiết để trong `docs/`.
> (Nguyên tắc L04 — progressive disclosure: đây là mục lục, không phải cả cuốn sách.)

## Dự án là gì

API quản lý chi tiêu cá nhân: người dùng ghi lại khoản chi theo **danh mục**, đặt
**ngân sách**, và xem **báo cáo** tổng hợp. Backend NestJS + TypeScript.

## Lệnh thiết yếu

| Việc | Lệnh |
|------|------|
| Cài & kiểm tra môi trường | `./init.sh` *(Phase 4)* |
| Chạy dev | `npm run start:dev` |
| Build | `npm run build` |
| Test (unit) | `npm test` |
| Test (e2e) | `npm run test:e2e` |
| Lint | `npm run lint` |

## Bản đồ harness (5 hệ thống con)

| Hệ thống | File trong repo | Trạng thái |
|----------|-----------------|-----------|
| 1. Instructions | `CLAUDE.md` + `docs/` | ✅ Phase 1 |
| 2. Scope | `feature_list.json` | ⏳ Phase 2 |
| 3. Verification | `test/`, `*.spec.ts`, `docs/definition-of-done.md` | ⏳ Phase 3 |
| 4. State | `claude-progress.md` | ⏳ Phase 4 |
| 5. Session Lifecycle | `init.sh` | ⏳ Phase 4 |

## Tài liệu chi tiết (đọc khi cần)

- `docs/architecture.md` — cấu trúc thư mục, tầng module/controller/service.
- `docs/conventions.md` — quy ước code, đặt tên, validation, error handling.
- *(sẽ bổ sung qua từng phase)*

## Quy tắc làm việc (Rules of engagement)

1. **Một feature mỗi lần.** Lấy feature *tiếp theo chưa xong* trong `feature_list.json`,
   làm xong trọn vẹn rồi mới sang feature khác. Không ôm nhiều việc cùng lúc. *(L07)*
2. **Chưa test = chưa xong.** Một feature chỉ "done" khi đạt definition-of-done:
   build xanh, lint sạch, có test pass. Đừng tuyên bố thắng lợi sớm. *(L09)*
3. **Repo là chân lý.** Mọi quyết định/tiến độ phải ghi vào file trong repo
   (`claude-progress.md`), không giữ trong trí nhớ phiên chat. *(L03, L05)*
4. **Commit nhỏ, rõ.** Mỗi feature một (vài) commit có message mô tả được "đã làm gì".
