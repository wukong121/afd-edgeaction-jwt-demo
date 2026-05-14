# APIM GA 兜底方案

如果客户对 Edge Actions（Preview）没信心，把 JWT 校验放到 APIM 的 `validate-jwt` policy。

## 优点
- ✅ GA，有 SLA
- ✅ 支持 RS256（自动从 JWKS 获取公钥）
- ✅ 支持 Microsoft Entra ID 颁发的 token，开箱即用
- ✅ 零代码，纯 XML policy
- ✅ 内置 claims 提取、缓存、时钟偏移容忍

## 架构

```
Client → AFD (CDN/缓存/WAF) → APIM (validate-jwt + 限流) → Backend
```

## 部署
1. 把 `validate-jwt.policy.xml` 内容粘到 APIM 的 inbound policy 编辑器
2. 替换 `<your-tenant-id>` / `api://your-app-id`
3. 在 AFD 上把 origin 指向 APIM 的 gateway URL

## 与 Edge Actions 配合
- AFD Edge Actions 做粗筛（取 token、看是否存在、early-reject 没 token 的请求）
- APIM 做强校验（签名、claims、required-claims）
- 双层防御，降低 APIM 压力 + 缩短认证失败的延迟
