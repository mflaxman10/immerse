// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import type { AnyAction } from "redux"
import type { ThunkDispatch } from "redux-thunk"
import type { AppState } from "vega/charts/types"

export type AppThunkDispatch = ThunkDispatch<AppState, any, AnyAction>
