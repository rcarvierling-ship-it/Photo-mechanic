import { useEffect } from 'react';
import MainLayout from './components/Layout/MainLayout';
import { useKeyboard } from './hooks/useKeyboard';
import { useAppStore } from './store/useAppStore';
import { useFileSystem } from './hooks/useFileSystem';

function App() {
  useKeyboard();
  const { darkMode } = useAppStore();
  const { openFolder } = useFileSystem();

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    const handler = () => openFolder();
    document.addEventListener('pm:openFolder', handler);
    return () => document.removeEventListener('pm:openFolder', handler);
  }, [openFolder]);

  return <MainLayout />;
}

export default App;
