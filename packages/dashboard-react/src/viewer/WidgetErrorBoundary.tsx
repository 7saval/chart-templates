import { Component, type ReactNode } from 'react'

type Props = { widgetId: string; children: ReactNode }
type State = { error: Error | null }

/** 위젯 하나가 던진 예외가 대시보드 전체를 깨뜨리지 않게 막는다. */
export class WidgetErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="dbd-widget-message dbd-widget-message--error" role="alert">
          위젯을 표시할 수 없습니다: {this.state.error.message}
        </div>
      )
    }
    return this.props.children
  }
}
