// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

export const typeAliases = {}

export const addTypeAlias = /** @param {any} chartType @param {any} alias */
(chartType, alias) => {
  ;/** @type {any} */(typeAliases)[chartType] = alias
}
