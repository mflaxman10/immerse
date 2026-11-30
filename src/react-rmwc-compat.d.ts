// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import * as React from "react"

declare module "react" {
  interface HTMLAttributes<T> {
    onPointerEnterCapture?: React.PointerEventHandler<T>
    onPointerLeaveCapture?: React.PointerEventHandler<T>
  }
}
