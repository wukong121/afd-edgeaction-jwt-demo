# Demo B — JWT 解析 + HMAC-SHA256 签名校验（实验性）

在边缘节点完整闭环验证 JWT，包含签名。

## ⚠️ 前提

依赖 Edge Actions runtime 暴露：
- `crypto.subtle.importKey` / `crypto.subtle.verify`
- `TextEncoder`
- `atob`

运行时是否支持这些 API **官方文档未说明**。**部署前必须先 probe**：

```bash
bash ../scripts/04-probe-runtime.sh
```

如果 probe 报错，回退用 Demo A（`jwtauth/`），签名验证放 APIM。

## 配置

修改 `edge_action.js` 顶部：
```javascript
const HMAC_SECRET = "your-shared-secret";  // 与发证方共享
```

⚠️ **生产建议**：
- 不要硬编码 secret，通过 Edge Action 的 `context` 字段注入
- HS256 在边缘做仅适合内部场景；对外（如 Microsoft Entra ID 颁发的 token）是 RS256，需要 JWKS + 公钥验证，更复杂

## 测试

```bash
bash ../scripts/03-test-demo-b.sh
```
