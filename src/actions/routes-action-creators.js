// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { push } from "connected-react-router"

/** @param {any} route */
export function navigate(route) {
  return (/** @param {any} dispatch */ (dispatch) => dispatch(push(route)))
}
