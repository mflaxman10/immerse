// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

export function isEnabledFromCookie(k: any) {
  return Boolean(document.cookie.match(`(^|; )${k}=true`))
}

export function getCookiesAsObj() {
  return document.cookie.split(";").reduce((a, d) => {
    const cookie: any = d.trim().split("=")
    ;(a as any)[cookie[0]] = cookie[1]
    return a
  }, {})
}

function enableCookie(feature: any) {
  document.cookie = `${feature}=true`
  return `${feature} was enabled`
}

function disableCookie(feature: any) {
  document.cookie = `${feature}=false;expires=Thu, 01 Jan 1970 00:00:01 GMT`
  return `${feature} was disabled`
}

function cookieIsEnabled(feature: any) {
  return ((document.cookie.match(`(^|; )${feature}=([^;]*)`) || 0) as any)[2]
}

export const enableCookieHandler = () => {
  if (window) {
    ;(window as any).enable = enableCookie
    ;(window as any).disable = disableCookie
    ;(window as any).isEnabled = cookieIsEnabled
  }
}
