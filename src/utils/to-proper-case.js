// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

/** @param {any} s */
export default function toProperCase(s) {
  return s.toLowerCase().replace(/^(.)|\s(.)/g, (/** @param {any} $1 */ ($1) => $1.toUpperCase()))
}
