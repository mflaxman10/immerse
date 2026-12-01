// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React, { useReducer } from "react"
import { ImmerseUIContext } from "./ImmerseUIContext"
import { defaultImmerseUIKeys } from "./constants"
import {
  setImmerseUIKey as setImmerseUIKeyAction,
  setImmerseUIKeys as setImmerseUIKeysAction,
  enableAllImmerseUIKeys as enableAllImmerseUIKeysAction,
  disableAllImmerseUIKeys as disableAllImmerseUIKeysAction
} from "./actions"
import reducer from "./reducer"
import GarbageUI from "./GarbageUI"

const immerseUIKeyActions = {}

export const getImmerseUIAction = (/** @param {any} action */ (action) => /** @type {any} */(immerseUIKeyActions)[action])

const ImmerseUIProvider = (/** @param {any} param0 */ ({ children }) => {
  const [immerseUIKeys, dispatch] = useReducer(reducer, defaultImmerseUIKeys)

  ;/** @type {any} */(immerseUIKeyActions).setImmerseUIKey = /** @param {any} key @param {any} value */
(key, value) =>
    dispatch(setImmerseUIKeyAction(key, value))
  ;/** @type {any} */(immerseUIKeyActions).setImmerseUIKeys = (/** @param {any} config */ (config) =>
    dispatch(setImmerseUIKeysAction(config)))
  ;/** @type {any} */(immerseUIKeyActions).toggleImmerseUIKey = (/** @param {any} key */ (key) =>
    dispatch(setImmerseUIKeyAction(key, !immerseUIKeys[key])))
  ;/** @type {any} */(immerseUIKeyActions).enableAllImmerseUIKeys = () =>
    dispatch(enableAllImmerseUIKeysAction())
  ;/** @type {any} */(immerseUIKeyActions).disableAllImmerseUIKeys = () =>
    dispatch(disableAllImmerseUIKeysAction())
  ;/** @type {any} */(immerseUIKeyActions).getImmerseUIKeys = () => immerseUIKeys

  return (
    <ImmerseUIContext.Provider
      value={{
        immerseUIKeys,
        immerseUIKeyActions
      }}
    >
      <GarbageUI />
      {children}
    </ImmerseUIContext.Provider>
  )
})

// the ImmerseUIProvider -only- pays attention to children, and we get a new list every time because of Reasons.
// so we just ignore it entirely and never re-render, only triggering when our context changes.
export default React.memo(ImmerseUIProvider, () => true)
