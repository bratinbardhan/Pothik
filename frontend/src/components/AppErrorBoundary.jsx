import React from "react";
import { StatusExperiencePage } from "../pages/StatusPages";

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleReset = this.handleReset.bind(this);
    this.handleGoHome = this.handleGoHome.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Intentionally suppress noisy user-facing error overlays; branded recovery UI takes over cleanly.
  }

  handleReset() {
    this.setState({ hasError: false });
    if (typeof this.props.onReset === "function") {
      this.props.onReset();
    }
  }

  handleGoHome() {
    this.setState({ hasError: false });
    if (typeof window !== "undefined") {
      window.location.assign("/");
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <StatusExperiencePage
          code="500"
          onRetry={this.handleReset}
          onGoHome={this.handleGoHome}
          customMessage="Pothik encountered an unexpected display interruption. Your saved preferences and downloaded Trip Pass PDFs are unaffected."
        />
      );
    }

    return this.props.children;
  }
}
