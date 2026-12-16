/**
 * 站点访问密码登录（替代原微信认证）。
 *
 * - 密码从环境变量 LOGIN_PASSWORD 读取（兼容 ACCESS_PASSWORD）；
 *   未配置时使用内置默认密码（Base64 编码保存，避免源码中出现明文）。
 * - 登录成功签发 HMAC-SHA256 签名 Cookie（HttpOnly / SameSite=Lax，30 天有效），
 *   服务端无状态校验，适用于 Vercel / Cloudflare Workers / Docker。
 * - 修改环境变量密码后，旧 Cookie 自动失效。
 */

import { webcrypto as nodeWebCrypto } from "node:crypto";

export const AUTH_COOKIE_NAME = "parse-auth";
export const AUTH_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

// 默认密码的 Base64 编码（解码后为内置默认值）
const DEFAULT_LOGIN_PASSWORD_B64 = "ZGhqMTIzNDU2";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function decodeBase64(value: string): string {
  if (typeof atob === "function") return atob(value);
  return Buffer.from(value, "base64").toString("utf8");
}

export function getLoginPassword(): string {
  const configured = (process.env.LOGIN_PASSWORD || process.env.ACCESS_PASSWORD || "").trim();
  return configured || decodeBase64(DEFAULT_LOGIN_PASSWORD_B64);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value: string): Uint8Array | null {
  try {
    const padded =
      value.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function getSubtle(): SubtleCrypto {
  const globalSubtle = (globalThis as unknown as { crypto?: Crypto }).crypto?.subtle;
  return (globalSubtle ?? nodeWebCrypto.subtle) as SubtleCrypto;
}

async function hmacSign(data: string, password: string): Promise<Uint8Array> {
  const subtle = getSubtle();
  const key = await subtle.importKey(
    "raw",
    encoder.encode(`parse-short-auth:${password}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await subtle.sign("HMAC", key, encoder.encode(data));
  return new Uint8Array(signature);
}

async function sha256(value: string): Promise<Uint8Array> {
  const subtle = getSubtle();
  const digest = await subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(digest);
}

/** 常量时间比较，避免密码校验的时序侧信道 */
export async function verifyLoginPassword(input: string): Promise<boolean> {
  if (typeof input !== "string" || input.length === 0) return false;
  const expected = getLoginPassword();
  const [a, b] = await Promise.all([sha256(input), sha256(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function createSessionToken(
  password: string = getLoginPassword(),
  ttlSeconds: number = AUTH_SESSION_TTL_SECONDS
): Promise<string> {
  const payload = bytesToBase64Url(
    encoder.encode(JSON.stringify({ exp: Date.now() + ttlSeconds * 1000 }))
  );
  const signature = bytesToBase64Url(await hmacSign(payload, password));
  return `v1.${payload}.${signature}`;
}

export async function verifySessionToken(
  token: string,
  password: string = getLoginPassword()
): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;

  const actual = base64UrlToBytes(parts[2]);
  if (!actual) return false;
  const expected = await hmacSign(parts[1], password);
  if (actual.length !== expected.length) return false;

  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected[i] ^ actual[i];
  }
  if (diff !== 0) return false;

  const payloadBytes = base64UrlToBytes(parts[1]);
  if (!payloadBytes) return false;
  try {
    const payload = JSON.parse(decoder.decode(payloadBytes)) as { exp?: unknown };
    return typeof payload.exp === "number" && payload.exp > Date.now();
  } catch {
    return false;
  }
}

export function readAuthToken(request: Request): string | null {
  const cookie = request.headers.get("cookie");
  if (!cookie) return null;
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${AUTH_COOKIE_NAME}=([^;]+)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export async function isAuthenticated(request: Request): Promise<boolean> {
  const token = readAuthToken(request);
  if (!token) return false;
  return verifySessionToken(token);
}

function isSecureRequest(request: Request): boolean {
  try {
    if (new URL(request.url).protocol === "https:") return true;
  } catch {
    // ignore
  }
  const proto = request.headers.get("x-forwarded-proto");
  return proto?.split(",")[0]?.trim().toLowerCase() === "https";
}

export function buildAuthCookie(
  request: Request,
  token: string,
  maxAgeSeconds: number = AUTH_SESSION_TTL_SECONDS
): string {
  const secure = isSecureRequest(request) ? "; Secure" : "";
  return `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function buildClearAuthCookie(request: Request): string {
  return buildAuthCookie(request, "", 0);
}
