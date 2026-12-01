/*!
 * css-var-polyfill.js - v1.0.0
 *
 * Copyright (c) 2018 Aaron Barker <http://aaronbarker.net>
 * Released under the MIT license
 *
 * Date: 2018-03-09
 */

/*
TODO:
X Maybe account for defaults: color: var(--header-color, blue);
- Verify cross domain working or not (it is working from dropbox)
- Option to wait to apply anything until all <link>s are parsed or inject what we have and update as each <link> returns
- Need to test on a more complex CSS file
- Option to save parsed file in local/session storage so there isn't a delay on additional page loads. Could only do it for links (with URLs to use as keys) and style blocks with IDs of some sort
- Need to test more complex values like rgba(255,0,0,0.5); and something with !important
- Try multiple links
- Local links
- Ajax driven site, or CSS added later the top of the stack
*/
const cssVarPoly = {
  init() {
    // first lets see if the browser supports CSS variables
    // No version of IE supports window.CSS.supports, so if that isn't supported in the first place we know CSS variables is not supported
    // Edge supports supports, so check for actual variable support
    if (
      window.CSS &&
      window.CSS.supports &&
      window.CSS.supports("(--foo: red)")
    ) {
      // this browser does support variables, abort
      // console.log('your browser supports CSS variables, aborting and letting the native support handle things.');
      return
    } else {
      // edge barfs on console statements if the console is not open... lame!
      // console.log('no support for you! polyfill all (some of) the things!!');
      document.querySelector("body").classList.add("cssvars-polyfilled")
    }

    ;/** @type {any} */(cssVarPoly).ratifiedVars = {}
    ;/** @type {any} */(cssVarPoly).varsByBlock = {}
    ;/** @type {any} */(cssVarPoly).oldCSS = {}

    // start things off
    cssVarPoly.findCSS()
    cssVarPoly.updateCSS()
  },

  // find all the css blocks, save off the content, and look for variables
  findCSS() {
    const styleBlocks = document.querySelectorAll(
      'style:not(.inserted),link[rel="stylesheet"]'
    )

    // we need to track the order of the style/link elements when we save off the CSS, set a counter
    let counter = 1

    // loop through all CSS blocks looking for CSS variables being set
    ;[].forEach.call(styleBlocks, (block) => {
      // console.log(block.nodeName);
      let theCSS
      if (/** @type {any} */(block).nodeName === "STYLE") {
        // console.log("style");
        theCSS = /** @type {any} */(block).innerHTML
        cssVarPoly.findSetters(theCSS, counter)
      } else if (/** @type {any} */(block).nodeName === "LINK") {
        // console.log("link");
        cssVarPoly.getLink(
          /** @type {any} */(block).getAttribute("href"),
          counter,
          /** @param {any} counter @param {any} request */
(counter, request) => {
            cssVarPoly.findSetters(request.responseText, counter)
            ;/** @type {any} */(cssVarPoly).oldCSS[counter] = request.responseText
            cssVarPoly.updateCSS()
          }
        )
        theCSS = ""
      }
      // save off the CSS to parse through again later. the value may be empty for links that are waiting for their ajax return, but this will maintain the order
      ;/** @type {any} */(cssVarPoly).oldCSS[counter] = theCSS
      counter++
    })
  },

  // find all the "--variable: value" matches in a provided block of CSS and add them to the master list
  /** @param {any} theCSS @param {any} counter */
findSetters(theCSS, counter) {
    // console.log(theCSS);
    ;/** @type {any} */(cssVarPoly).varsByBlock[counter] = theCSS.match(/(--.+:.+;)/g) || []
  },

  // run through all the CSS blocks to update the variables and then inject on the page
  updateCSS() {
    // first lets loop through all the variables to make sure later vars trump earlier vars
    cssVarPoly.ratifySetters(/** @type {any} */(cssVarPoly).varsByBlock)

    // loop through the css blocks (styles and links)
    for (const curCSSID in /** @type {any} */(cssVarPoly).oldCSS) {
      // console.log("curCSS:",oldCSS[curCSSID]);
      const newCSS = cssVarPoly.replaceGetters(
        /** @type {any} */(cssVarPoly).oldCSS[curCSSID],
        /** @type {any} */(cssVarPoly).ratifiedVars
      )
      // put it back into the page
      // first check to see if this block exists already
      if (document.querySelector(`#inserted${curCSSID}`)) {
        // console.log("updating")
        document.querySelector(`#inserted${curCSSID}`).innerHTML = newCSS
      } else {
        const style = document.createElement("style")
        style.type = "text/css"
        style.innerHTML = newCSS
        style.classList.add("inserted")
        style.id = `inserted${curCSSID}`
        document.getElementsByTagName("head")[0].appendChild(style)
      }
    }
  },

  // parse a provided block of CSS looking for a provided list of variables and replace the --var-name with the correct value
  /** @param {any} curCSS @param {any} varList */
replaceGetters(curCSS, varList) {
    // console.log(varList);
    for (const theVar in varList) {
      // console.log(theVar);
      // match the variable with the actual variable name
      const getterRegex = new RegExp(`var\\(\\s*${theVar}\\s*\\)`, "g")
      // console.log(getterRegex);
      // console.log(curCSS);
      curCSS = curCSS.replace(getterRegex, varList[theVar])

      // now check for any getters that are left that have fallbacks
      const getterRegex2 = new RegExp("var\\(\\s*.+\\s*,\\s*(.+)\\)", "g")
      // console.log(getterRegex);
      // console.log(curCSS);
      const matches = curCSS.match(getterRegex2)
      if (matches) {
        // console.log("matches",matches);
        matches.forEach((/** @param {any} match */ (match) => {
          // console.log(match.match(/var\(.+,\s*(.+)\)/))
          // find the fallback within the getter
          curCSS = curCSS.replace(match, match.match(/var\(.+,\s*(.+)\)/)[1])
        }))
      }

      // curCSS = curCSS.replace(getterRegex2,varList[theVar]);
    }
    // console.log(curCSS);
    return curCSS
  },

  // determine the css variable name value pair and track the latest
  /** @param {any} varList */
ratifySetters(varList) {
    // console.log("varList:",varList);
    // loop through each block in order, to maintain order specificity
    for (const curBlock in varList) {
      const curVars = varList[curBlock]
      // console.log("curVars:",curVars);
      // loop through each var in the block
      curVars.forEach((/** @param {any} theVar */ (theVar) => {
        // console.log(theVar);
        // split on the name value pair separator
        const matches = theVar.split(/:\s*/)
        // put it in an object based on the varName. Each time we do this it will override a previous use and so will always have the last set be the winner
        // 0 = the name, 1 = the value, strip off the ; if it is there
        ;/** @type {any} */(cssVarPoly).ratifiedVars[matches[0]] = matches[1].replace(/;/, "")
      }))
    }
  },

  // get the CSS file (same domain for now)
  /** @param {any} url @param {any} counter @param {any} success */
getLink(url, counter, success) {
    const request = new XMLHttpRequest()
    request.open("GET", url, true)
    request.overrideMimeType("text/css;")
    request.onload = function () {
      if (request.status >= 200 && request.status < 400) {
        // Success!
        // console.log(request.responseText);
        if (typeof success === "function") {
          success(counter, request)
        }
      } else {
        // We reached our target server, but it returned an error
        console.warn("an error was returned from:", url)
      }
    }

    request.onerror = function () {
      // There was a connection error of some sort
      console.warn("we could not get anything from:", url)
    }

    request.send()
  }
}

export default cssVarPoly
