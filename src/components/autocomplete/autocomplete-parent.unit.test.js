// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

// Integration-style coverage for the hooks-converted autocomplete state
// HOC: exercises real DOM events through the real presentational
// component rather than mocking the leaf, so the full prop contract
// (state derivation, keyboard navigation, options-change refiltering)
// is verified end to end.

import React from "react"
import { render, fireEvent } from "@testing-library/react"
import AutocompleteParent from "./autocomplete-parent"
import { KEYCODE } from "constants/keycode"

const OPTIONS = [
  { value: "alpha", label: "alpha" },
  { value: "beta", label: "beta" },
  { value: "gamma", label: "gamma" }
]

function renderParent(props = {}) {
  const utils = render(
    <AutocompleteParent
      options={OPTIONS}
      selectedOption={{ value: "" }}
      {...props}
    />
  )
  const input = utils.container.querySelector("input.autocomplete-input-elm")
  return { input, ...utils }
}

/** @param {any} container */
function dropdownItems(container) {
  return container.querySelectorAll('[data-testid="autocomplete-dropdown-item"]')
}

describe("AutocompleteParent integration", () => {
  it("initializes input value from selectedOption", () => {
    const { input } = renderParent({ selectedOption: { value: "beta" } })
    expect(/** @type {any} */(input).value).toBe("beta")
  })

  it("typing filters the dropdown options", () => {
    const { input, container } = renderParent()
    fireEvent.change(input, { target: { value: "bet" } })
    const items = dropdownItems(container)
    expect(items.length).toBe(1)
    expect(items[0].textContent).toContain("beta")
  })

  it("shows all options when input is clicked", () => {
    const { input, container } = renderParent()
    fireEvent.click(input)
    expect(dropdownItems(container).length).toBe(OPTIONS.length)
  })

  it("arrow keys navigate and enter selects", () => {
    const updateValue = jest.fn()
    const { input, container } = renderParent({ updateValue })
    fireEvent.click(input)
    fireEvent.focus(input)
    fireEvent.keyDown(input, { keyCode: KEYCODE.ArrowDown })
    fireEvent.keyDown(input, { keyCode: KEYCODE.ArrowDown })
    fireEvent.keyDown(input, { keyCode: KEYCODE.Enter })
    expect(updateValue).toHaveBeenCalled()
    expect(updateValue.mock.calls[0][0].value).toBe("beta")
    expect(/** @type {any} */(input).value).toBe("beta")
    // dropdown closed after selection
    expect(dropdownItems(container).length).toBe(0)
  })

  it("escape closes the dropdown without selecting", () => {
    const updateValue = jest.fn()
    const { input, container } = renderParent({ updateValue })
    fireEvent.click(input)
    fireEvent.focus(input)
    expect(dropdownItems(container).length).toBeGreaterThan(0)
    fireEvent.keyDown(input, { keyCode: KEYCODE.Esc })
    expect(dropdownItems(container).length).toBe(0)
    expect(updateValue).not.toHaveBeenCalled()
  })

  it("clicking a dropdown option selects it", () => {
    const updateValue = jest.fn()
    const { input, container } = renderParent({ updateValue })
    fireEvent.click(input)
    const items = dropdownItems(container)
    fireEvent.click(items[2])
    expect(updateValue.mock.calls[0][0].value).toBe("gamma")
    expect(/** @type {any} */(input).value).toBe("gamma")
  })

  it("re-filters when options prop changes with updateOptionsOnPropsChange", () => {
    const { input, container, rerender } = renderParent({
      updateOptionsOnPropsChange: true
    })
    fireEvent.change(input, { target: { value: "alp" } })
    expect(dropdownItems(container).length).toBe(1)

    rerender(
      <AutocompleteParent
        options={[
          { value: "alpha", label: "alpha" },
          { value: "alpine", label: "alpine" },
          { value: "beta", label: "beta" }
        ]}
        selectedOption={{ value: "" }}
        updateOptionsOnPropsChange={true}
      />
    )
    const items = dropdownItems(container)
    expect(items.length).toBe(2)
    expect(items[1].textContent).toContain("alpine")
  })

  it("does not re-filter on options change without the flag", () => {
    const { input, container, rerender } = renderParent()
    fireEvent.change(input, { target: { value: "alp" } })
    expect(dropdownItems(container).length).toBe(1)
    rerender(
      <AutocompleteParent
        options={[
          { value: "alpha", label: "alpha" },
          { value: "alpine", label: "alpine" },
          { value: "beta", label: "beta" }
        ]}
        selectedOption={{ value: "" }}
      />
    )
    // still only the originally filtered option
    expect(dropdownItems(container).length).toBe(1)
  })
})
