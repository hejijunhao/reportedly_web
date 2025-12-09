import type { LLMProvider, DateRange } from '../types';

interface SettingsProps {
  provider: LLMProvider;
  onProviderChange: (provider: LLMProvider) => void;
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  onReset: () => void;
  onExportReport: () => void;
  isLoading: boolean;
}

const DATE_PRESETS: DateRange[] = [
  { label: 'All time' },
  {
    label: 'Last 7 days',
    from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    to: new Date(),
  },
  {
    label: 'Last 30 days',
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    to: new Date(),
  },
  {
    label: 'This month',
    from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: new Date(),
  },
  {
    label: 'Last month',
    from: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1),
    to: new Date(new Date().getFullYear(), new Date().getMonth(), 0),
  },
];

export function Settings({
  provider,
  onProviderChange,
  dateRange,
  onDateRangeChange,
  onReset,
  onExportReport,
  isLoading,
}: SettingsProps) {
  return (
    <div className="settings">
      <div className="setting-group">
        <label>LLM Provider</label>
        <select
          value={provider}
          onChange={(e) => onProviderChange(e.target.value as LLMProvider)}
          disabled={isLoading}
        >
          <option value="anthropic">Claude (Anthropic)</option>
          <option value="openai">GPT-4 (OpenAI)</option>
        </select>
      </div>

      <div className="setting-group">
        <label>Date Range</label>
        <select
          value={dateRange.label}
          onChange={(e) => {
            const preset = DATE_PRESETS.find((p) => p.label === e.target.value);
            if (preset) onDateRangeChange(preset);
          }}
          disabled={isLoading}
        >
          {DATE_PRESETS.map((preset) => (
            <option key={preset.label} value={preset.label}>
              {preset.label}
            </option>
          ))}
        </select>
      </div>

      <div className="setting-group actions">
        <button onClick={onReset} disabled={isLoading} className="secondary">
          New Session
        </button>
        <button onClick={onExportReport} disabled={isLoading}>
          Export Report
        </button>
      </div>
    </div>
  );
}
