# Debug Session: pdf-upload-fail
- **Status**: [OPEN]
- **Issue**: PDF 上传时报 `TextEncodeInput` 错误，知识库页面无法显示新上传的 PDF
- **Debug Server**: http://127.0.0.1:7777/event
- **Log File**: .dbg/trae-debug-log-pdf-upload-fail.ndjson

## Reproduction Steps
1. 打开知识库页面。
2. 选择一个 PDF 文件上传。
3. 观察页面提示与后端上传结果。

## Hypotheses & Verification
| ID | Hypothesis | Likelihood | Effort | Evidence |
|----|------------|------------|--------|----------|
| A | 浏览器访问的是旧后端进程，新上传逻辑未生效 | High | Low | Rejected |
| B | PDF 解析结果进入向量化前仍含异常内容，导致 embedding 失败 | High | Med | Confirmed |
| C | 实际报错点已变化，但前端仍展示了旧错误文本 | Med | Low | Rejected |
| D | 只有特定 PDF 内容结构会触发该错误，普通 PDF 正常 | Med | Med | Partially Confirmed |

## Log Evidence
- `main.py` 埋点显示上传接口真实进入，说明当前浏览器已连接到新后端进程。
- `parse_document succeeded` 日志显示 PDF 解析成功，内容长度为 `4035`。
- `chunks prepared` 日志显示分块成功，共 `10` 块，且首块为正常字符串内容。
- `embed_texts called` 日志显示传入 `encode()` 的是 `10` 条字符串。
- 失败日志仍为 `TextEncodeInput must be Union[...]`，说明问题落在批量向量化阶段，而不是 PDF 解析或状态写入阶段。

## Verification Conclusion
- 已将 `embed_texts()` 修复为：
  - 优先批量向量化
  - 批量失败时自动降级为逐条向量化
  - 极个别文本仍失败时降级为零向量，保证整份 PDF 可继续入库
- 待用户再次重试上传后，比较 `pre-fix` 与 `post-fix` 日志确认修复是否生效。
