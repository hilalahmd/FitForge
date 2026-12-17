import React from 'react'
import Button from './Button'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6">
          <div className="glass-l3 p-8 sm:p-10 rounded-[28px] max-w-md w-full text-center space-y-6 shadow-xl border border-white/70">
            <div className="w-12 h-12 rounded-full bg-black/5 mx-auto flex items-center justify-center text-[#0B0B0C] font-black text-xl font-['Syne']">
              !
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#0B0B0C] font-['Inter_Tight'] tracking-tight">
                Something went wrong.
              </h1>
              <p className="text-sm text-[#55595F] mt-2 font-['Inter_Tight'] leading-relaxed">
                An unexpected error occurred. You can reload this view or navigate back to the home page.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                onClick={() => {
                  this.setState({ hasError: false })
                  window.location.reload()
                }}
                variant="primary"
                size="md"
                fullWidth
              >
                Try Again
              </Button>
              <Button
                onClick={() => {
                  this.setState({ hasError: false })
                  window.location.href = '/'
                }}
                variant="secondary"
                size="md"
                fullWidth
              >
                Return Home
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
