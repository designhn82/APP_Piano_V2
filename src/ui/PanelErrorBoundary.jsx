import React from "react";

export default class PanelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null, crashId: null };
  }

  static getDerivedStateFromError(error) {
    return { error, crashId: `panel_${Date.now().toString(36)}` };
  }

  componentDidCatch(error, info) {
    this.setState({ info });
    try {
      this.props?.onLog?.(`PANEL ERROR ${this.props?.title || "panel"}: ${error?.message || error}`);
    } catch {}
    try {
      console.error(`[PanelErrorBoundary] ${this.props?.title || "panel"}`, error, info);
    } catch {}
  }

  reset = () => {
    this.setState({ error: null, info: null, crashId: null });
    try { this.props?.onReset?.(); } catch {}
  };

  render() {
    const { error, crashId } = this.state;
    if (!error) return this.props.children;

    const title = this.props?.title || "Panel";
    const message = error?.message || String(error || "Unknown error");
    return (
      <div className="panel-error-boundary phase75-error-card" role="alert">
        <div className="phase75-error-head">
          <div>
            <b>⚠ {title} tạm dừng để bảo vệ phần mềm</b>
            <span>Lỗi này đã bị cô lập trong panel, app chính vẫn tiếp tục chạy.</span>
          </div>
          <button type="button" onClick={this.reset}>Reset panel</button>
        </div>
        <pre>{message}</pre>
        <small>Mã lỗi: {crashId}. Hãy xuất debug package nếu cần rà soát sâu.</small>
      </div>
    );
  }
}
