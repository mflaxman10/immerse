// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/** @param {any} type @param {any} payload */
export default function action(type, payload) {
  return {
    type,
    ...payload
  }
}
