# Demo A — JWT 解析 + Claims 校验

边缘节点解析 JWT，校验 `exp` / `nbf` / `iss` / `aud`，并把 user 信息透传到源站。**不做签名校验**（建议放在源站或 APIM）。

## 修改配置

打开 `edge_action.js`，修改顶部三个常量：

```javascript
const EXPECTED_ISS    = "https://login.microsoftonline.com/00000000-0000-0000-0000-000000000000/v2.0";
const EXPECTED_AUD    = "api://your-app-id";
const LOGIN_REDIRECT  = "https://login.contoso.com/signin";
```

## 本地测试

```bash
cd ../  # 回到项目根
bash scripts/02-test-demo-a.sh
```

## 测试用例覆盖

`test_cases.json` 包含 6 个用例：
- ✅ `valid_token_in_authorization_header` — 合法 JWT 在 Authorization header 里
- ✅ `valid_token_in_cookie` — 合法 JWT 在 Cookie 里
- ❌ `missing_token` — 没带 token，应 302 跳登录页
- ❌ `expired_token` — 过期 token，应 401
- ❌ `bad_issuer` — issuer 不匹配，应 401
- ❌ `malformed_token` — 格式错误，应 401

## 生成测试 JWT

```bash
python3 ../scripts/05-gen-test-jwt.py
```
