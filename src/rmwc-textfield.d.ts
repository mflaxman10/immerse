// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"

declare module "@rmwc/textfield" {
  interface TextFieldProps {
    onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
    onInput?: React.FormEventHandler<HTMLInputElement | HTMLTextAreaElement>
    onBlur?: React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>
  }
}
