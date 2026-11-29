// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import "styles"
import React from "react"
import { createRoot } from "react-dom/client"
import AppRoot from "./containers/application-root"
import "./startup"

const target = document.getElementById("root")

createRoot(target).render(
  <AppRoot
    {...{
      debug: true,
      debugExternal: false
    }}
  />
)
