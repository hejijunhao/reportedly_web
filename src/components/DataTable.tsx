import type { QueryResult } from '../types';

interface DataTableProps {
  result: QueryResult;
  maxRows?: number;
}

export function DataTable({ result, maxRows = 20 }: DataTableProps) {
  const displayRows = result.rows.slice(0, maxRows);
  const hasMore = result.rows.length > maxRows;

  return (
    <div className="data-table-container">
      <table className="data-table">
        <thead>
          <tr>
            {result.columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {displayRows.map((row, i) => (
            <tr key={i}>
              {result.columns.map((col) => (
                <td key={col}>{formatValue(row[col])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {hasMore && (
        <div className="table-footer">
          Showing {maxRows} of {result.rows.length} rows
        </div>
      )}
    </div>
  );
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'number') {
    // Format numbers with commas and 2 decimal places for currency
    if (Number.isInteger(value)) {
      return value.toLocaleString();
    }
    return value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (value instanceof Date) {
    return value.toLocaleDateString();
  }
  return String(value);
}
