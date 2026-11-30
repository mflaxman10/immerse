// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"
import {
  Checkbox as RMWCCheckbox,
  CheckboxProps as RMWCCheckboxProps
} from "@rmwc/checkbox"

export type CheckboxProps = RMWCCheckboxProps &
  React.InputHTMLAttributes<HTMLInputElement>

const RMWCCheckboxCompat = (RMWCCheckbox as unknown) as React.ComponentType<
  CheckboxProps
>

export const Checkbox = (props: CheckboxProps) => (
  <RMWCCheckboxCompat {...props} />
)

export default Checkbox
