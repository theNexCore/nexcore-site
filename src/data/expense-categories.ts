/**
 * Where a business expense goes, following the expense lines on the IRS Schedule C (2025).
 * An S corporation, partnership or nonprofit files a different form with slightly different
 * lines, so the accountant should confirm these before they're used for a return.
 */
export interface Category { id: string; name: string; line: string; /** Not a business expense: left out of the totals. */ out?: true }

export const categories: Category[] = [
  { id: 'advertising', name: 'Advertising', line: '8' },
  { id: 'car', name: 'Car and truck', line: '9' },
  { id: 'commissions', name: 'Commissions and fees', line: '10' },
  { id: 'contract', name: 'Contract labor', line: '11' },
  { id: 'benefits', name: 'Employee benefits', line: '14' },
  { id: 'insurance', name: 'Insurance (not health)', line: '15' },
  { id: 'mortgage', name: 'Mortgage interest', line: '16a' },
  { id: 'interest', name: 'Other interest', line: '16b' },
  { id: 'legal', name: 'Legal and professional', line: '17' },
  { id: 'office', name: 'Office expense', line: '18' },
  { id: 'retirement', name: 'Pension and profit-sharing', line: '19' },
  { id: 'rent-equipment', name: 'Rent: vehicles and equipment', line: '20a' },
  { id: 'rent', name: 'Rent: building and other property', line: '20b' },
  { id: 'repairs', name: 'Repairs and maintenance', line: '21' },
  { id: 'supplies', name: 'Supplies', line: '22' },
  { id: 'taxes', name: 'Taxes and licenses', line: '23' },
  { id: 'travel', name: 'Travel', line: '24a' },
  { id: 'meals', name: 'Meals', line: '24b' },
  { id: 'utilities', name: 'Utilities', line: '25' },
  { id: 'wages', name: 'Wages', line: '26' },
  { id: 'software', name: 'Software and subscriptions', line: '27b' },
  { id: 'bank', name: 'Bank and card fees', line: '27b' },
  { id: 'other', name: 'Other business expense', line: '27b' },
  { id: 'equipment', name: 'Big purchase: equipment or furniture', line: '13' },
  { id: 'loan', name: 'Loan payment, the part that isn’t interest', line: '', out: true },
  { id: 'transfer', name: 'Moved between our own accounts', line: '', out: true },
  { id: 'owner', name: 'Owner’s draw', line: '', out: true },
  { id: 'personal', name: 'Personal, not business', line: '', out: true },
];
export const categoryOf = (id: string | null) => categories.find((c) => c.id === id);
