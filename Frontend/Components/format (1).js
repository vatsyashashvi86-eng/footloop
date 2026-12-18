const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const formatPrice = (n) => inr.format(n);

export const LOW_STOCK_AT = 3; // "Only N left" is shown at or below this

// Pretty label for the category column
export const categoryLabel = (c) => ({ running: 'Running', casual: 'Casual', basketball: 'Basketball' }[c] || c);

const dt = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
export const formatDateTime = (d) => dt.format(new Date(d));
