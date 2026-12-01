// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import { Switch } from "../../widgets/switch/Switch"
import { TextField } from "../../widgets/text-field/TextField"
import CustomSelector from "../custom-selector/custom-selector"
import React from "react"

const RenderBoolean = ({ flag, value, callback, disabled }: any) => (
  <Switch
    checked={value}
    onChange={(e: any) => callback(flag, e.target.checked)}
    {...{ disabled }}
  />
)

const RenderNumber = ({ flag, value, callback, disabled }: any) =>
  disabled ? (
    <span>{value}</span>
  ) : (
    <TextField
      type="number"
      label={flag}
      value={value}
      onChange={(e) => callback(flag, Number(e.target.value))}
      {...{ disabled }}
    />
  )

const RenderString = ({ flag, value, callback, disabled }: any) =>
  disabled ? (
    <span>{value}</span>
  ) : (
    <TextField
      label={flag}
      value={value}
      onChange={(e) => callback(flag, e.target.value)}
      {...{ disabled }}
    />
  )

const RenderDropDown = ({ flag, value, callback, options, disabled }: any) => {
  if (disabled) {
    const label =
      options.find((opt: any) => opt.value === value)?.label || value
    return <span>{label}</span>
  }
  return (
    <CustomSelector
      currentValue={value}
      onChange={(v: any) => callback(flag, v)}
      options={options}
      disabled={disabled}
    />
  )
}

const typeDispatch = {
  boolean: RenderBoolean,
  number: RenderNumber,
  string: RenderString,
  dropdown: RenderDropDown
}

export const RenderTypeInput = ({
  def,
  values,
  callback,
  disabled = false
}: any) => {
  const RenderComponent = (typeDispatch as any)[def.type]

  if (!RenderComponent) {
    return <div>`Invalid flag type : ${def.type}`</div>
  }

  return (
    <RenderComponent
      flag={def.key}
      value={values[def.key]}
      callback={callback}
      disabled={disabled}
      {...def}
    />
  )
}
