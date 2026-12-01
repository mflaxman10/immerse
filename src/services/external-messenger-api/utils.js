// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

const defaultHandlerFilter = /** @param {any} existing @param {any} filteredValue */
(existing, filteredValue) =>
  existing.responseKey !== filteredValue.responseKey

export const filterHandlers = /** @param {any} handlers @param {any} value */
(
  handlers,
  value,
  callback = defaultHandlerFilter
) => {
  return handlers.filter((/** @param {any} h */ (h) => callback(h, value)))
}
