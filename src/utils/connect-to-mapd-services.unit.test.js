// SPDX-FileCopyrightText: Copyright (c) 2026, NVIDIA CORPORATION & AFFILIATES. All rights reserved.
// SPDX-License-Identifier: Apache-2.0

import React from "react"
import PropTypes from "prop-types"
import { render, screen } from "@testing-library/react"
import connectToMapDServices from "./connect-to-mapd-services"

describe("connectToMapDServices", () => {
  const Leaf = (/** @param {any} props */ (props) => (
    <div data-testid="leaf">{props.MapD ? props.MapD.marker : "no-services"}</div>
  ))
  ;/** @type {any} */(Leaf).propTypes = { MapD: PropTypes.object }

  class LegacyProvider extends React.Component {
    getChildContext() {
      return { MapD: this.props.services }
    }
    render() {
      return this.props.children
    }
  }
  LegacyProvider.childContextTypes = { MapD: PropTypes.object }
  LegacyProvider.propTypes = { services: PropTypes.object, children: PropTypes.node }

  it("injects MapD from legacy context as a prop", () => {
    const Connected = connectToMapDServices(Leaf)
    render(
      <LegacyProvider services={{ marker: "injected" }}>
        <Connected />
      </LegacyProvider>
    )
    expect(screen.getByTestId("leaf").textContent).toBe("injected")
  })

  it("passes through own props unchanged", () => {
    const Spy = (/** @param {any} props */ (props) => {
      expect(props.own).toBe("yes")
      return <div data-testid="leaf" />
    })
    ;/** @type {any} */(Spy).propTypes = { own: PropTypes.string }
    const Connected = connectToMapDServices(Spy)
    render(
      <LegacyProvider services={{}}>
        <Connected own="yes" />
      </LegacyProvider>
    )
  })

  it("sets a wrapped displayName", () => {
    const Named = () => null
    Named.displayName = "Fancy"
    expect(connectToMapDServices(Named).displayName).toBe("MapD(Fancy)")
    const Anonymous = () => null
    expect(connectToMapDServices(Anonymous).displayName).toBe("MapD(Anonymous)")
  })
})
