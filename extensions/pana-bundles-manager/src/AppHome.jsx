import { render, Component } from 'preact';
import { useState, useEffect, useCallback } from 'preact/hooks';
import { listBundles, deleteBundle } from './api/metaobjects.js';
import { emptyForm, parentVariantGid } from './lib/bundle.js';
import { BundleList } from './components/BundleList.jsx';
import { BundleEditor } from './components/BundleEditor.jsx';

export default async () => {
  render(<App />, document.body);
};

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { err: null };
  }
  static getDerivedStateFromError(err) {
    return { err };
  }
  componentDidCatch(err) {
    console.error('Bundles render error:', err);
  }
  render() {
    const e = this.state['err'];
    if (e) {
      return (
        <s-page heading="Bundles">
          <s-section>
            <s-banner tone="critical" heading="Something went wrong">
              {String((e && e.message) || e)}
            </s-banner>
          </s-section>
        </s-page>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [view, setView] = useState('list');
  const [bundles, setBundles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBundles(await listBundles());
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      shopify.toast.show(`Failed to load bundles: ${message}`, { isError: true });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(emptyForm());
    setView('editor');
  };
  const openEdit = (bundle) => {
    setEditing(structuredClone(bundle));
    setView('editor');
  };
  const backToList = () => {
    setEditing(null);
    setView('list');
    load();
  };

  const onDelete = async (bundle) => {
    try {
      await deleteBundle(bundle.id, parentVariantGid(bundle));
      shopify.toast.show('Bundle deleted');
      load();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      shopify.toast.show(`Delete failed: ${message}`, { isError: true });
    }
  };

  if (view === 'editor' && editing) {
    return <BundleEditor initial={editing} onDone={backToList} />;
  }
  return (
    <ErrorBoundary>
      <BundleList
        bundles={bundles}
        loading={loading}
        error={error}
        onCreate={openCreate}
        onEdit={openEdit}
        onDelete={onDelete}
      />
    </ErrorBoundary>
  );
}
