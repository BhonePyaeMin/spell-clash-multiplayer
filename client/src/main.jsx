import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { initNet, useGame, socket } from './store.js';
import { runtime } from './runtime.js';
import './styles.css';

class Boundary extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() { return this.state.err ? <div className="crash"><h2>Something broke</h2><pre>{String(this.state.err)}</pre><button onClick={() => location.reload()}>Reload</button></div> : this.props.children; }
}
initNet();
window.__sc = { runtime, useGame, socket }; // debug handle for testing
createRoot(document.getElementById('root')).render(<Boundary><App /></Boundary>);
