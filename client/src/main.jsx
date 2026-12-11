import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { initNet } from './store.js';
import './styles.css';

class Boundary extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() { return this.state.err ? <div className="crash"><h2>Something broke</h2><pre>{String(this.state.err)}</pre><button onClick={() => location.reload()}>Reload</button></div> : this.props.children; }
}
initNet();
createRoot(document.getElementById('root')).render(<Boundary><App /></Boundary>);
