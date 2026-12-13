import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected UI error occurred.",
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-10 max-w-xl rounded-xl border border-[#B83227]/30 bg-white p-6 text-[#132625] shadow-sm">
          <div className="flex items-center gap-2 text-[#B83227]">
            <AlertTriangle className="h-5 w-5" />
            <h2 className="text-sm font-bold uppercase tracking-wide">
              Workspace Recovery Mode
            </h2>
          </div>
          <p className="mt-2 text-xs text-[#132625]/80">
            A view encountered a runtime issue: {this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#132625] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#1f3342]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#C97A1B]" />
            Reset View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
