// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"
import PropTypes from "prop-types"
import Icon from "components/icon/icon"

SearchInput.propTypes = {
  updateSearchVal: PropTypes.func.isRequired,
  placeholder: PropTypes.string.isRequired,
  searchVal: PropTypes.string.isRequired
}

/** @param {any} param0 */
export function SearchInput({ updateSearchVal, searchVal, placeholder }) {
  const onSearch = (/** @param {any} e */ (e) => {
    updateSearchVal(e.target.value)
  })
  const clearSearch = () => {
    updateSearchVal("")
  }
  return (
    <div className="search-input-comp">
      <Icon name="search" />
      <input
        data-testid={"dashboard-search-bar-field"}
        className="dashboard-search-bar-field"
        onChange={onSearch}
        placeholder={placeholder}
        value={searchVal}
      />
      {searchVal.length > 0 && (
        <button
          className="dashboard-search-bar-clear button icon-btn clear-search"
          onClick={clearSearch}
        >
          <Icon name="x" />
        </button>
      )}
    </div>
  )
}

export default SearchInput
