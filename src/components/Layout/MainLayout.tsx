import { useAppStore } from '../../store/useAppStore';
import Toolbar from './Toolbar';
import Sidebar from './Sidebar';
import StatusBar from './StatusBar';
import ContactSheet from '../Browser/ContactSheet';
import PhotoViewer from '../Viewer/PhotoViewer';
import Slideshow from '../Viewer/Slideshow';
import MetadataPanel from '../Metadata/MetadataPanel';
import EXIFPanel from '../Metadata/EXIFPanel';
import IngestDialog from '../Ingest/IngestDialog';
import StationeryPadDialog from '../Metadata/StationeryPad';
import ShortcutsDialog from '../Common/ShortcutsDialog';
import CodeRefDialog from '../Common/CodeRefDialog';

export default function MainLayout() {
  const store = useAppStore();

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-pm-bg text-pm-text">
      {/* Top toolbar */}
      <Toolbar />

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        {store.showSidebar && store.viewMode === 'browser' && <Sidebar />}

        {/* Center content */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {store.viewMode === 'browser' && <ContactSheet />}
          {store.viewMode === 'viewer' && <PhotoViewer />}
          {store.viewMode === 'slideshow' && <Slideshow />}
        </div>

        {/* Right panels */}
        {store.viewMode === 'browser' && (
          <>
            {store.showMetadataPanel && <MetadataPanel />}
            {store.showEXIFPanel && <EXIFPanel />}
          </>
        )}
      </div>

      {/* Status bar */}
      <StatusBar />

      {/* Modals */}
      {store.ingestOpen && <IngestDialog />}
      {store.stationeryOpen && <StationeryPadDialog />}
      {store.shortcutsOpen && <ShortcutsDialog />}
      {store.codeRefOpen && <CodeRefDialog />}
    </div>
  );
}
