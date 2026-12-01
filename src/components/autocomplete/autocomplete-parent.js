// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React, { useState } from "react"
import Autocomplete from "components/autocomplete/autocomplete"
import { KEYCODE } from "constants/keycode"
import { process } from "utils/ImmerseSQLPlusPlus/parser"

const searchFilter = /** @param {any} alias @param {any} options */
(value = "", alias, options = []) => {
  if (value === "") {
    return options
  } else {
    return options.filter((option) => {
      const searchVal = value.toLowerCase()
      const optionVal = option[alias]?.toLowerCase()
      return optionVal?.includes(searchVal)
    })
  }
}

const getProcessedOptionValue = /** @param {any} option @param {any} props */
(option, props) => {
  const valueKey = props.valueAlias || "value"
  return option
    ? option.sharedCustom || option.globalCustom
      ? process(option[valueKey], {
          useDisplayName: true
        })
      : option[valueKey]
    : ""
}

const autocompleteMethods = (/** @param {any} props */ (props) => {
  const changeOpenState = (/** @param {any} open */ (open) => {
    props.setOpenState(() => open)
    props.setHighlightIndex(null)
    if (props.onOpenChange) {
      props.onOpenChange(open)
    }
  })

  const submitValue = (/** @param {any} option */ (option) => {
    changeOpenState(false)
    props.setInputState(() => "blur")
    if (
      !props.forceComplete ||
      (props.forceComplete && props.matchingOptions.length)
    ) {
      props.setSelectedOption(() => option)
      props.setInputValue(getProcessedOptionValue(option, props))
      if (props.updateValue) {
        props.updateValue(option, props.multiSourceIndex)
      }
    } else {
      props.setInputValue(getProcessedOptionValue(props.selectedOption, props))
    }
    if (props.onExit) {
      props.onExit()
    }
  })

  const closeAutocomplete = () => {
    changeOpenState(false)
    props.setInputState(() => "blur")
    if (props.selectedOption[props.valueAlias]) {
      props.setInputValue(getProcessedOptionValue(props.selectedOption, props))
    }
    if (props.onExit) {
      props.onExit()
    }
  }

  const tabInput = () => {
    if (props.isOpen && props.matchingOptions.length) {
      const index = props.highlightIndex || 0
      props.setInputValue(
        getProcessedOptionValue(props.matchingOptions[index], props)
      )
      props.setHighlightIndex(index)
    }
  }

  const nextOption = () => {
    const index =
      props.highlightIndex === null ||
      props.highlightIndex + 1 >= props.matchingOptions.length
        ? 0
        : props.highlightIndex + 1
    changeOpenState(true)
    props.setDidMouseMove(false)
    props.setHighlightIndex(index)
    props.setForceIntoViewIndex(index)
  }
  const prevOption = () => {
    const index =
      props.highlightIndex === null || props.highlightIndex <= 0
        ? props.matchingOptions.length - 1
        : props.highlightIndex - 1
    changeOpenState(true)
    props.setDidMouseMove(false)
    props.setHighlightIndex(index)
    props.setForceIntoViewIndex(index)
  }

  const getValidOption = () => {
    if (props.highlightIndex) {
      return props.matchingOptions[props.highlightIndex]
    } else {
      const matchingIndex = props.matchingOptions
        .map((/** @param {any} option */ (option) => option.value))
        .indexOf(props.inputValue)
      return props.forceComplete || matchingIndex >= 0
        ? props.matchingOptions[Math.max(matchingIndex, 0)]
        : { value: props.inputValue }
    }
  }

  return Object.assign(
    {},
    {
      submitValue,
      closeAutocomplete,
      searchOptions: (/** @param {any} str */ (str) =>
        props.setMatchingOptions(() =>
          searchFilter(str, props.valueAlias, getInitialOptions(props))
        )),
      resetOptions: () =>
        props.setMatchingOptions(() => getInitialOptions(props)),
      enterKey: () => submitValue(getValidOption()),
      escKey: closeAutocomplete,
      tabKey: tabInput,
      arrowDownKey: nextOption,
      arrowUpKey: prevOption,
      showEmptyState: !props.matchingOptions.length && props.forceComplete,
      resetInputState: () => props.setInputState(null),
      changeOpenState
    },
    props
  )
})

const autocompleteEventHandlers = {
  onClickOutside: (/** @param {any} props */ (props) => (/** @param {any} e */ (e) => {
    if (props.parentClickOutside) {
      const shouldClose = props.parentClickOutside(e)
      if (shouldClose) {
        props.closeAutocomplete()
      }
    } else {
      props.closeAutocomplete()
    }
  })),
  onKeyDown: (/** @param {any} props */ (props) => (/** @param {any} e */ (e) => {
    switch (e.keyCode) {
      case KEYCODE.Enter:
        if (props.isFocus) {
          e.preventDefault()
          if (props.stopPropagation) {
            props.stopPropagation()
          }
          props.enterKey()
        }
        break
      case KEYCODE.Esc:
        if (props.isFocus) {
          e.preventDefault()
          if (props.stopPropagation) {
            props.stopPropagation()
          }
          props.escKey()
        }
        break
      case KEYCODE.Tab:
        if (props.isFocus && props.isOpen) {
          e.preventDefault()
          props.tabKey()
        }
        break
      case KEYCODE.ArrowDown:
        if (props.isFocus) {
          e.preventDefault()
          props.arrowDownKey()
        }
        break
      case KEYCODE.ArrowUp:
        if (props.isFocus) {
          e.preventDefault()
          props.arrowUpKey()
        }
        break
      default:
        return
    }
  })),
  mouseMove: (/** @param {any} props */ (props) => () => {
    props.setDidMouseMove(true)
  }),
  optionEnter: (/** @param {any} props */ (props) => (/** @param {any} index */ (index) => {
    if (props.didMouseMove) {
      props.setHighlightIndex(index)
      props.setForceIntoViewIndex(null)
      if (props.onEnter) {
        props.onEnter(props.matchingOptions[index])
      }
    }
  })),
  optionLeave: (/** @param {any} props */ (props) => (/** @param {any} index */ (index) => {
    if (index === props.highlightIndex) {
      props.setForceIntoViewIndex(null)
      props.setHighlightIndex(null)

      if (props.onLeave) {
        props.onLeave()
      }
    }
  })),
  optionClick: (/** @param {any} props */ (props) => (/** @param {any} option */ (option) => {
    props.submitValue(option)
  })),
  inputOnChange: (/** @param {any} props */ (props) => (/** @param {any} e */ (e) => {
    const value = e.target.value
    if (props.updateInputValue) {
      props.updateInputValue(value)
    }
    props.searchOptions(value)
    props.setInputValue(() => value)
    props.changeOpenState(true)
  })),
  inputOnClick: (/** @param {any} props */ (props) => () => {
    if (props.inputOnClick) {
      props.inputOnClick()
      return
    }
    props.changeOpenState(true)
    props.setInputState(() => "select")
    props.resetOptions()
  }),
  inputOnClear: (/** @param {any} props */ (props) => () => {
    props.changeOpenState(true)
    props.setInputValue(() => "")
    props.setInputState(() => "focus")
    props.resetOptions()
  }),
  inputOnFocus: (/** @param {any} props */ (props) => () => {
    props.setFocus(() => true)
  }),
  inputOnBlur: (/** @param {any} props */ (props) => () => {
    props.setFocus(() => false)
  })
}

/** @param {any} props */
function getInitialOptions(props) {
  return props.options || []
}

const withAutocompleteState = (/** @param {any} Component */ (Component) => (/** @param {any} props */ (props) => {
  const [didMouseMove, setDidMouseMove] = useState(false)
  const [forceIntoViewIndex, setForceIntoViewIndex] = useState(null)
  const [highlightIndex, setHighlightIndex] = useState(null)
  const [inputValue, setInputValue] = useState(() =>
    getProcessedOptionValue(props.selectedOption, props)
  )
  const [inputState, setInputState] = useState(() =>
    props.openByDefault || props.selectInputwithoutDropdown ? "select" : null
  )
  const [matchingOptions, setMatchingOptions] = useState(() =>
    getInitialOptions(props)
  )
  const [selectedOption, setSelectedOption] = useState(
    () => props.selectedOption || { value: "" }
  )
  const [isFocus, setFocus] = useState(null)
  const [isOpen, setOpenState] = useState(() => props.openByDefault || false)
  const [forceComplete, setForceComplete] = useState(
    () => props.forceComplete || false
  )
  const [valueAlias, setValueAlias] = useState(
    () => props.valueAlias || "value"
  )

  // lifecycle(componentWillReceiveProps): re-filter when the options prop
  // changes and updateOptionsOnPropsChange is set — see the original
  // band-aid comment. Uses React's render-phase adjustment pattern, which
  // skips the initial mount like cWRP did.
  const [prevOptions, setPrevOptions] = useState(props.options)
  if (props.options !== prevOptions) {
    setPrevOptions(props.options)
    if (props.updateOptionsOnPropsChange) {
      setMatchingOptions(
        searchFilter(inputValue, valueAlias, getInitialOptions(props))
      )
    }
  }

  const stateProps = {
    didMouseMove,
    setDidMouseMove,
    forceIntoViewIndex,
    setForceIntoViewIndex,
    highlightIndex,
    setHighlightIndex,
    inputValue,
    setInputValue,
    inputState,
    setInputState,
    matchingOptions,
    setMatchingOptions,
    selectedOption,
    setSelectedOption,
    isFocus,
    setFocus,
    isOpen,
    setOpenState,
    forceComplete,
    setForceComplete,
    valueAlias,
    setValueAlias
  }

  const base = { ...props, ...stateProps }
  // mapProps(autocompleteMethods): returns Object.assign({}, methods, base)
  const merged = autocompleteMethods(base)
  // withHandlers(autocompleteEventHandlers): instantiate each curried handler
  const handlers = Object.keys(autocompleteEventHandlers).reduce(
    (acc, key) => ({ ...acc, [key]: /** @type {any} */(autocompleteEventHandlers)[key](merged) }),
    {}
  )

  return <Component {...merged} {...handlers} />
}))

export default withAutocompleteState(Autocomplete)
