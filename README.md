# Azure Front Door Edge Actions — JWT 解析 Demo

> 对标 AWS CloudFront Lambda@Edge 的边缘 JWT 认证场景，使用 Azure Front Door Edge Actions（Public Preview）实现。

## 📦 目录结构

```
afd-edgeaction-jwt-demo/
├── README.md                       # 本文件
├── jwtauth/                        # Demo A：JWT 解析 + claims 校验（推荐起步）
│   ├── edge_action.js
│   ├── edge_actions.d.ts
│   ├── jsconfig.json
│   ├── test_cases.json
│   └── README.md
├── jwtauth-hmac/                   # Demo B：JWT 解析 + HMAC-SHA256 签名校验（实验性）
│   ├── edge_action.js
│   ├── edge_actions.d.ts
│   ├── jsconfig.json
│   ├── test_cases.json
│   └── README.md
└── scripts/
    ├── 01-pull-image.sh            # 拉取官方 dev container 镜像
    ├── 02-test-demo-a.sh           # 用 dev container 沙箱跑 Demo A 测试
    ├── 03-test-demo-b.sh           # 跑 Demo B 测试（HMAC 签名验证，需 crypto.subtle）
    ├── 04-probe-runtime.sh         # 探测 Edge Actions JS runtime 支持哪些 API
    └── 05-gen-test-jwt.py          # 本地生成测试用 JWT（HS256）
```

## 🎯 解决什么问题

复刻 AWS 这篇博客的场景：[Signed Cookie based authentication with CloudFront and Lambda@Edge](https://aws.amazon.com/cn/blogs/networking-and-content-delivery/signed-cookie-based-authentication-with-amazon-cloudfront-and-aws-lambdaedge-part-1-authentication/)

**在边缘节点（不回源）就完成：**
1. 从请求头/Cookie 里取 JWT
2. 解析 JWT，校验 `exp` / `iss` / `aud`
3. 不合法 → 直接 401 或重定向到登录页（不消耗源站算力）
4. 合法 → 把 user-id / email / roles 作为 header 透传给源站

## 🆚 两个 Demo 的区别

| 项目 | Demo A `jwtauth` | Demo B `jwtauth-hmac` |
|---|---|---|
| 解析 JWT | ✅ | ✅ |
| 校验 exp / iss / aud | ✅ | ✅ |
| **校验签名** | ❌（信任上游） | ✅（HMAC-SHA256） |
| 依赖的 runtime API | `JSON`、`Date` | `JSON`、`atob`、`crypto.subtle`、`TextEncoder` |
| handler 类型 | 同步 | `async` |
| 推荐场景 | 边缘做粗筛，源站/APIM 做强校验 | 边缘做完整闭环 |

> **生产建议**：先用 Demo A 跑通，签名校验放 APIM 的 `validate-jwt` policy（GA、零代码、有 SLA）。Demo B 当成 PoC 验证 runtime 能力。

## 🚀 测试流程

### 前置条件
- **Linux 主机**（或 WSL2），带 KVM 支持
- Docker
- VS Code（可选，用于走完整 IDE 体验）

### 步骤
```bash
cd afd-edgeaction-jwt-demo

# 1) 拉镜像（约 1.5 GB）
bash scripts/01-pull-image.sh

# 2) 探测 runtime API（先看 crypto.subtle 是否可用）
bash scripts/04-probe-runtime.sh

# 3) 跑 Demo A 测试
bash scripts/02-test-demo-a.sh

# 4) 跑 Demo B 测试（如果 step 2 显示 crypto.subtle 可用）
bash scripts/03-test-demo-b.sh
```

## 🛠 部署到 Azure Front Door

CLI 仅支持 `new` / `test`，**生产部署需要走以下三种方式之一**：

1. **VS Code 扩展**：`ms-edgeactions.afd-edgeactions`
2. **REST API**：`Microsoft.Cdn/edgeActions`（API 版本 `2025-12-01-preview`）
   - https://learn.microsoft.com/en-us/rest/api/edge-actions/edge-actions
3. **Azure CLI 扩展**：`az edge-action`
   - https://learn.microsoft.com/en-us/cli/azure/service-page/azure%20front%20door%20edge%20actions

部署完成后，在 AFD profile 上把 Edge Action attach 到指定 endpoint 的 route，并选择执行点（hook_point：viewer-request / origin-request / origin-response / viewer-response）。

## ⚠️ Preview 警告

Edge Actions 当前是 **Public Preview**：
- 没有 SLA
- 计费模型可能变
- API 版本可能不兼容升级
- 文档不完整（Microsoft Learn 只有 REST API 参考，无概念/教程页）
- 反馈渠道：扩展页注明 *"Contact your Microsoft PM directly"*

**生产建议组合**：边缘做粗筛（Edge Actions/Rules Engine）+ 源站/APIM 做强校验。

## 📚 参考资料

- [REST API 文档](https://learn.microsoft.com/en-us/rest/api/edge-actions/edge-actions?view=rest-edge-actions-2025-12-01-preview)
- [VS Code 扩展](https://marketplace.visualstudio.com/items?itemName=ms-edgeactions.afd-edgeactions)
- [Dev Container 模板仓库](https://github.com/Azure/edgeactions-devcontainers)
- [AFD Rules Engine（GA 兜底方案）](https://learn.microsoft.com/en-us/azure/frontdoor/front-door-rules-engine-actions)
