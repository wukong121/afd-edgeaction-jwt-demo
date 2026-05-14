/** @import {EdgeActionEvent} from "./edge_actions" */

// ==================== 配置 ====================
// 生产建议：通过 Edge Action 的 context 注入这些值，避免硬编码
const EXPECTED_ISS    = "https://login.microsoftonline.com/00000000-0000-0000-0000-000000000000/v2.0";
const EXPECTED_AUD    = "api://your-app-id";
const LOGIN_REDIRECT  = "https://login.contoso.com/signin";
const COOKIE_NAME     = "id_token";   // 可选：从 Cookie 取 JWT 的字段名

// ==================== 工具函数 ====================

/**
 * Base64URL 解码（JWT 用的是 base64url，不是普通 base64）
 * @param {string} str
 * @returns {string}
 */
function base64UrlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    var out = '';
    for (var i = 0; i < str.length; i += 4) {
        var a = chars.indexOf(str.charAt(i));
        var b = chars.indexOf(str.charAt(i + 1));
        var c = chars.indexOf(str.charAt(i + 2));
        var d = chars.indexOf(str.charAt(i + 3));
        out += String.fromCharCode((a << 2) | (b >> 4));
        if (c !== -1) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
        if (d !== -1) out += String.fromCharCode(((c & 3) << 6) | d);
    }
    return out;
}

/**
 * 解析 JWT（不校验签名）
 * @param {string} token
 * @returns {{header: object, payload: object, signature: string} | null}
 */
function parseJwt(token) {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
        return {
            header:    JSON.parse(base64UrlDecode(parts[0])),
            payload:   JSON.parse(base64UrlDecode(parts[1])),
            signature: parts[2]
        };
    } catch (e) {
        return null;
    }
}

/**
 * 从 Cookie header 字符串中取出某个 cookie 的值
 * @param {string} cookieHeader
 * @param {string} name
 * @returns {string | null}
 */
function getCookie(cookieHeader, name) {
    if (!cookieHeader) return null;
    const parts = cookieHeader.split(';');
    for (let i = 0; i < parts.length; i++) {
        const kv = parts[i].trim().split('=');
        if (kv[0] === name) return kv.slice(1).join('=');
    }
    return null;
}

/**
 * 从 event.request 中提取 JWT —— 优先 Authorization: Bearer xxx，其次 Cookie
 * @param {object} request
 * @returns {string | null}
 */
function extractToken(request) {
    const authHeader = request.headers['authorization'] || request.headers['Authorization'];
    if (authHeader && authHeader.indexOf('Bearer ') === 0) {
        return authHeader.substring(7).trim();
    }
    const cookieHeader = request.headers['cookie'] || request.headers['Cookie'];
    return getCookie(cookieHeader, COOKIE_NAME);
}

/**
 * 返回 401 响应
 */
function unauthorized(event, reason) {
    event.response.response_code = 401;
    event.response.headers['content-type'] = 'application/json';
    event.response.headers['x-auth-fail']  = reason;
    event.response.body = JSON.stringify({ error: 'unauthorized', reason: reason });
    return event;
}

/**
 * 302 重定向到登录页
 */
function redirectToLogin(event) {
    event.response.response_code = 302;
    event.response.headers['location'] =
        LOGIN_REDIRECT + '?returnUrl=' + encodeURIComponent(event.request.uri);
    return event;
}

// ==================== 主 Handler ====================

/**
 * @param {EdgeActionEvent} event
 * @returns {EdgeActionEvent}
 */
function handler(event) {
    // 1) 取 token
    const token = extractToken(event.request);
    if (!token) return redirectToLogin(event);

    // 2) 解析 JWT
    const jwt = parseJwt(token);
    if (!jwt) return unauthorized(event, 'malformed_jwt');

    // 3) 校验 claims
    const now = Math.floor(Date.now() / 1000);

    if (jwt.payload.exp && jwt.payload.exp < now) {
        return unauthorized(event, 'expired');
    }
    if (jwt.payload.nbf && jwt.payload.nbf > now) {
        return unauthorized(event, 'not_yet_valid');
    }
    if (EXPECTED_ISS && jwt.payload.iss !== EXPECTED_ISS) {
        return unauthorized(event, 'bad_issuer');
    }
    if (EXPECTED_AUD) {
        // aud 可能是字符串或数组
        const aud = jwt.payload.aud;
        const audOk = (typeof aud === 'string' && aud === EXPECTED_AUD)
                   || (Array.isArray(aud) && aud.indexOf(EXPECTED_AUD) >= 0);
        if (!audOk) return unauthorized(event, 'bad_audience');
    }

    // 4) 透传 claims 到源站，源站不用再解一遍
    event.request.headers['x-user-id']    = jwt.payload.sub   || '';
    event.request.headers['x-user-email'] = jwt.payload.email || '';
    event.request.headers['x-user-name']  = jwt.payload.name  || '';
    event.request.headers['x-user-roles'] =
        Array.isArray(jwt.payload.roles) ? jwt.payload.roles.join(',') : '';

    // 5) 放行
    return event;
}
