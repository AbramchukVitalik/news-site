import { CalendarDays, X } from 'lucide-react';

function openCalendar(event) {
  // Native date inputs provide the calendar UI in supported browsers.
  try {
    event.currentTarget.showPicker?.();
  } catch {
    // Browsers without a programmatic picker still open it on normal click.
  }
}

export default function NewsDateFilter({
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  onClear
}) {
  const hasFilter = Boolean(fromDate || toDate);

  return (
    <div className="news-date-filter">
      <div className="news-date-filter-title">
        <CalendarDays size={17} />
        <span>Выбрать новости по дате</span>
      </div>
      <label>
        <span>С даты</span>
        <input
          type="date"
          value={fromDate}
          max={toDate || undefined}
          onClick={openCalendar}
          onChange={event => onFromDateChange(event.target.value)}
        />
      </label>
      <label>
        <span>По дату</span>
        <input
          type="date"
          value={toDate}
          min={fromDate || undefined}
          onClick={openCalendar}
          onChange={event => onToDateChange(event.target.value)}
        />
      </label>
      {hasFilter && (
        <button type="button" className="clear-date-filter" onClick={onClear}>
          <X size={14} /> Сбросить
        </button>
      )}
    </div>
  );
}
