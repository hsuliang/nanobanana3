---
description: NanoBanana3 教學網站維護與發布規範（頁尾日期與當日版本號自動遞增）
---

# NanoBanana3 專案規則

## 每次更新網站時自動更新頁尾日期與版本號

凡是修改本專案的網站內容（`index.html`、`css/`、`js/`、`assets/`）並準備提交／推送前，**必須**同步更新 `index.html` 頁尾 `<time id="last-updated">` 的更新日期與版本號：

1. **格式**：`YYYY/MM/DD vN`（同時同步更新 `datetime="YYYY-MM-DD"` 屬性），例如：
   ```html
   <time id="last-updated" datetime="2026-12-26">2026/12/26 v7</time>
   ```
2. **日期與版本遞增規則**：
   - 先取得當日系統日期（`YYYY/MM/DD`），並讀取 `index.html` 中 `#last-updated` 目前的日期與版本號。
   - **同一天再次更新**：維持當日日期，將版本號 `vN` 自動遞增為 `v(N+1)`（例如 `2026/12/26 v7` → `2026/12/26 v8`）。
   - **跨日首次更新**：將日期改為當日，並將版本號重置為 `v1`（例如 `2026/12/27 v1`）。
3. **驗證**：更新完畢後再與該次改動一併 `git commit` 與 `git push`。
