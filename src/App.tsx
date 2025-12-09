import { useAnalysis } from './hooks/useAnalysis';
import { MessageList } from './components/MessageList';
import { ChatInput } from './components/ChatInput';
import { Settings } from './components/Settings';
import './App.css';

function App() {
  const {
    messages,
    isLoading,
    provider,
    setProvider,
    dateRange,
    setDateRange,
    sendQuestion,
    exportReport,
    reset,
  } = useAnalysis();

  const handleExportReport = async () => {
    const report = await exportReport();
    // Download as markdown file
    const blob = new Blob([report], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Reportedly</h1>
        <p>AI-Powered Analytics Dashboard</p>
      </header>

      <Settings
        provider={provider}
        onProviderChange={setProvider}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onReset={reset}
        onExportReport={handleExportReport}
        isLoading={isLoading}
      />

      <main className="main">
        <MessageList messages={messages} />
      </main>

      <footer className="footer">
        <ChatInput onSubmit={sendQuestion} isLoading={isLoading} />
      </footer>
    </div>
  );
}

export default App;
