// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

export const mergeNewWindbarbTransformState = (
  prevTransform: any,
  newTransform: any
) =>
  newTransform.length >= prevTransform.length
    ? newTransform.map((item: any, i: any) => ({
        ...(prevTransform[i] || {}),
        ...item
      }))
    : prevTransform.map((item: any, i: any) => ({
        ...(newTransform[i] || {}),
        ...item
      }))
