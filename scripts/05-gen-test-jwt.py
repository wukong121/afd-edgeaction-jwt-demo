#!/usr/bin/env python3
"""
生成测试用 JWT (HS256)。
用途：填充 test_cases.json，或本地手测 Edge Action。

依赖：仅 Python 标准库
用法：
    python3 05-gen-test-jwt.py                         # 生成一组示例 token
    python3 05-gen-test-jwt.py --secret mysecret      # 自定义签名 secret
    python3 05-gen-test-jwt.py --exp-in 3600          # 1小时后过期
    python3 05-gen-test-jwt.py --expired              # 已过期 token
"""
import argparse, base64, hmac, hashlib, json, time, sys


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def sign_hs256(payload: dict, secret: str, header: dict = None) -> str:
    h = header or {"alg": "HS256", "typ": "JWT"}
    seg1 = b64url(json.dumps(h, separators=(",", ":")).encode())
    seg2 = b64url(json.dumps(payload, separators=(",", ":")).encode())
    signing_input = f"{seg1}.{seg2}".encode()
    sig = hmac.new(secret.encode(), signing_input, hashlib.sha256).digest()
    seg3 = b64url(sig)
    return f"{seg1}.{seg2}.{seg3}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--secret", default="my-shared-secret-change-me")
    ap.add_argument("--iss", default="https://login.microsoftonline.com/00000000-0000-0000-0000-000000000000/v2.0")
    ap.add_argument("--aud", default="api://your-app-id")
    ap.add_argument("--sub", default="user-123")
    ap.add_argument("--email", default="alice@contoso.com")
    ap.add_argument("--name", default="Alice")
    ap.add_argument("--roles", default="user,admin")
    ap.add_argument("--exp-in", type=int, default=3600, help="过期时间（秒，从现在算）")
    ap.add_argument("--expired", action="store_true", help="生成已过期 token")
    args = ap.parse_args()

    now = int(time.time())
    exp = now - 60 if args.expired else now + args.exp_in

    payload = {
        "iss":   args.iss,
        "aud":   args.aud,
        "sub":   args.sub,
        "email": args.email,
        "name":  args.name,
        "roles": args.roles.split(","),
        "iat":   now,
        "nbf":   now,
        "exp":   exp,
    }

    token = sign_hs256(payload, args.secret)
    print("=== Generated JWT ===")
    print(token)
    print()
    print("=== Payload ===")
    print(json.dumps(payload, indent=2))
    print()
    print("=== Use in curl ===")
    print(f'curl -H "Authorization: Bearer {token}" https://your-afd-endpoint.azurefd.net/api/data')


if __name__ == "__main__":
    main()
