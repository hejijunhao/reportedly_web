import type { Message } from '../types';
import { DataTable } from './DataTable';

interface MessageListProps {
  messages: Message[];
}

export function MessageList({ messages }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="message-list empty">
        <div className="welcome">
          <h2>Welcome to Reportedly</h2>
          <p>Ask questions about your sales, orders, and reservations data.</p>
          <div className="examples">
            <p>Try asking:</p>
            <ul>
              <li>"What were total sales last month?"</li>
              <li>"Which menu items are selling best at Temper?"</li>
              <li>"Show me reservation trends by day of week"</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="message-list">
      {messages.map((message) => (
        <div key={message.id} className={`message ${message.role}`}>
          <div className="message-header">
            <span className="role">
              {message.role === 'user' ? 'You' : 'Analyst'}
            </span>
            <span className="timestamp">
              {message.timestamp.toLocaleTimeString()}
            </span>
          </div>
          <div className="message-content">
            {message.content}
          </div>
          {message.sql && (
            <div className="sql-block">
              <div className="sql-header">SQL Query</div>
              <pre><code>{message.sql}</code></pre>
            </div>
          )}
          {message.queryResult && message.queryResult.rows.length > 0 && (
            <DataTable result={message.queryResult} />
          )}
        </div>
      ))}
    </div>
  );
}
