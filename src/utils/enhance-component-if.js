// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/** @param {any} hoc @param {any} condition */
export default function enhanceComponentIf(hoc, condition) {
  return (/** @param {any} BaseComponent */ (BaseComponent) => (condition ? hoc(BaseComponent) : BaseComponent))
}
