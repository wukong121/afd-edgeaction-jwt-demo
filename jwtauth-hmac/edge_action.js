/** @import {EdgeActionEvent} from "./edge_actions" */

// ==================== 配置 ====================
const EXPECTED_ISS    = "https://login.microsoftonline.com/<your-tenant-id>/v2.0";
const EXPECTED_AUD    = "api://your-app-id";
const HMAC_SECRET     = "my-shared-secret-change-me";  // 与发证方共享的密钥
const LOGIN_REDIRECT  = "https://login.contoso.com/signin";
const COOKIE_NAME     = "id_token";

// ⚠️ 警告：本 demo 依赖 crypto.subtle 和 TextEncoder。
// Edge Actions runtime 是否暴露这些 API 未被官方文档说明。
// 请先运行 `bash scripts/04-probe-runtime.sh` 确认。
// 如果不可用，请使用 Demo A 的 jwtauth/，签名验证放到 APIM 或源站。

// ==================== 工具函数 ====================
function base64UrlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    return atob(str);
}

function base64UrlToBytes(str) {
    const bin = base64UrlDecode(str);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
}

function strToBytes(s) {
    return new TextEncoder().encode(s);
}

function parseJwt(token) {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
        return {
            header:    JSON.parse(base64UrlDecode(parts[0])),
            payload:   JSON.parse(base64UrlDecode(parts[1])),
            signature: parts[2],
            signing_input: parts[0] + '.' + parts[1]
        };
    } catch (e) { return null; }
}

function getCookie(cookieHeader, name) {
    if (!cookieHeader) return null;
    const parts = cookieHeader.split(';');
    for (let i = 0; i < parts.length; i++) {
        const kv = parts[i].trim().split('=');
        if (kv[0] === name) return kv.slice(1).join('=');
    }
    return null;
}

function extractToken(request) {
    const authHeader = request.headers['authorization'] || request.headers['Authorization'];
    if (authHeader && authHeader.indexOf('Bearer ') === 0) {
        return authHeader.substring(7).trim();
    }
    const cookieHeader = request.headers['cookie'] || request.headers['Cookie'];
    return getCookie(cookieHeader, COOKIE_NAME);
}

function unauthorized(event, reason) {
    event.response.response_code = 401;
    event.response.headers['content-type'] = 'application/json';
    event.response.headers['x-auth-fail']  = reason;
    event.response.body = JSON.stringify({ error: 'unauthorized', reason: reason });
    return event;
}

function redirectToLogin(event) {
    event.response.response_code = 302;
    event.response.headers['location'] =
        LOGIN_REDIRECT + '?returnUrl=' + encodeURIComponent(event.request.uri);
    return event;
}

/**
 * HMAC-SHA256 验证（异步）
 * @param {string} signingInput
 * @param {Uint8Array} expectedSig
 * @param {string} secret
 * @returns {Promise<boolean>}
 */
async function verifyHmacSha256(signingInput, expectedSig, secret) {
    const key = await crypto.subtle.importKey(
        "raw",
        strToBytes(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"]
    );
    return await crypto.subtle.verify(
        "HMAC",
        key,
        expectedSig,
        strToBytes(signingInput)
    );
}

// ==================== 主 Handler（async） ====================

/**
 * @param {EdgeActionEvent} event
 * @returns {Promise<EdgeActionEvent>}
 */
async function handler(event) {
    const token = extractToken(event.request);
    if (!token) return redirectToLogin(event);

    const jwt = parseJwt(token);
    if (!jwt) return unauthorized(event, 'malformed_jwt');

    // 仅支持 HS256
    if (jwt.header.alg !== 'HS256') {
        return unauthorized(event, 'unsupported_alg');
    }

    // 1) 校验签名
    const sigBytes = base64UrlToBytes(jwt.signature);
    let sigOk = false;
    try {
        sigOk = await verifyHmacSha256(jwt.signing_input, sigBytes, HMAC_SECRET);
    } catch (e) {
        return unauthorized(event, 'crypto_error');
    }
    if (!sigOk) return unauthorized(event, 'bad_signature');

    // 2) 校验 claims
    const now = Math.floor(Date.now() / 1000);
    if (jwt.payload.exp && jwt.payload.exp < now) return unauthorized(event, 'expired');
    if (jwt.payload.nbf && jwt.payload.nbf > now) return unauthorized(event, 'not_yet_valid');
    if (EXPECTED_ISS && jwt.payload.iss !== EXPECTED_ISS) return unauthorized(event, 'bad_issuer');
    if (EXPECTED_AUD) {
        const aud = jwt.payload.aud;
        const audOk = (typeof aud === 'string' && aud === EXPECTED_AUD)
                   || (Array.isArray(aud) && aud.indexOf(EXPECTED_AUD) >= 0);
        if (!audOk) return unauthorized(event, 'bad_audience');
    }

    // 3) 透传 claims
    event.request.headers['x-user-id']    = jwt.payload.sub   || '';
    event.request.headers['x-user-email'] = jwt.payload.email || '';
    event.request.headers['x-user-name']  = jwt.payload.name  || '';
    event.request.headers['x-user-roles'] =
        Array.isArray(jwt.payload.roles) ? jwt.payload.roles.join(',') : '';
    event.request.headers['x-jwt-verified'] = 'true';

    return event;
}
