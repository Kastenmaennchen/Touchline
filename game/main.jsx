import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import Demo from './src'
import Career from './career/ui/Career'

// The menu is the front door. "#match" and "#demo" still open the original demo directly.
function Root() {
  const [demo, setDemo] = useState(['#match', '#demo'].includes(location.hash))
  return demo ? (
    <Demo
      leave={() => {
        history.replaceState(null, '', location.pathname + location.search)
        setDemo(false)
      }}
    />
  ) : (
    <Career
      playDemo={() => {
        window.scrollTo(0, 0)
        setDemo(true)
      }}
    />
  )
}
createRoot(document.querySelector('#root')).render(<Root />)
