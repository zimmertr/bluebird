import React from 'react'
import ReactDOM from 'react-dom/client'
import ScoringPage from './components/ScoringPage'
import ErrorBoundary from './components/ErrorBoundary'
// The app's face, imported here rather than from index.css, whose @import
// Tailwind inlines without rebasing the font files' paths.
import '@fontsource-variable/inter'
import './index.css'

// A separate Vite entry rather than a route inside App: this page is text, and
// sharing the app's entry would make a scoring link download the whole map.
// Nothing here may import from the App tree, directly or transitively.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ScoringPage />
    </ErrorBoundary>
  </React.StrictMode>,
)
