// ASIK FIX (pre-existing): `BlockErrorBoundary` dipakai di TemplateEngine tapi tak ada. Minimal per-block error boundary.
import React from 'react'

export class BlockErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error(`Block render crash [${this.props.blockType}]:`, error, info) }
  render() {
    if (this.state.error) {
      if (this.props.mode === 'print') return null
      return (
        <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg text-xs text-yellow-800">
          Blok “{String(this.props.blockType)}” gagal ditampilkan.
        </div>
      )
    }
    return this.props.children
  }
}

export default BlockErrorBoundary
