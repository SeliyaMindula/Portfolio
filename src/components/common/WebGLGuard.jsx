import React from "react";
import { hasWebGL } from "../game/engine/webgl";

let support = null;
const webglSupported = () => {
  if (support === null) support = hasWebGL();
  return support;
};

/**
 * Wraps purely decorative WebGL effects. Renders nothing when WebGL is
 * unavailable, and hides the effect (instead of crashing the page) if the
 * renderer throws, so the classic portfolio always works.
 */
class WebGLGuard extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // Decorative only: failing silently is the intended behaviour.
  }

  render() {
    if (this.state.failed || !webglSupported()) return null;
    return this.props.children;
  }
}

export default WebGLGuard;
