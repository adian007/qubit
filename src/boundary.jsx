import { Component } from "react";

// Last line of defence: show a way out instead of a blank page. Restored drafts
// could repeat the failure, so the second action discards them.
export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  discard() {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("qubit.tabs.")) sessionStorage.removeItem(key);
    location.replace("/#home");
    location.reload();
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="shell page" role="alert">
        <h1>Something went wrong</h1>
        <p>Reload to restore your open circuits.</p>
        <button className="primary" onClick={() => location.reload()}>
          Reload
        </button>{" "}
        <button onClick={this.discard}>Discard open tabs and restart</button>
      </div>
    );
  }
}
