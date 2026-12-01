// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import {
  getFeatureFlag,
  available_feature_flags
} from "components/control-panel/featureflags"

export let usingExternalListeners = false

/** @param {any} newUsingExternalListeners */
export function setUsingExternalListeners(newUsingExternalListeners) {
  usingExternalListeners = newUsingExternalListeners
}

/** @type {any} */
let validOrigins = []

/** @param {any} newValidOrigins */
export function setValidOrigins(newValidOrigins) {
  validOrigins = newValidOrigins
}

/** @param {any} origin */
export function isValidOrigin(origin) {
  return (
    !getFeatureFlag(/** @type {any} */(available_feature_flags).EMBEDDED_API_SECURITY) ||
    validOrigins.includes(origin)
  )
}
