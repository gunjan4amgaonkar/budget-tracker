export const DASHBOARD_DATA: DashboardData = {
  period: { year: 2026, monthIndex: 11, today: 19 },
  totals: { spent: 69200, income: 112000 },
  previous: { spent: 55800, income: 105000 },
  alerts: [
    {
      id: 'food-budget',
      tone: 'danger',
      title: 'Food is over budget',
      detail: '₹18,450 spent of ₹15,000, 23% over with 12 days left',
    },
    {
      id: 'card-due',
      tone: 'warn',
      title: 'Credit card bill due in 3 days',
      detail: 'HDFC Credit Card · ₹18,950 due on 22 Dec',
    },
    {
      id: 'spend-up',
      tone: 'info',
      title: 'Spending is up 24%',
      detail: '₹13,400 more than this point in November',
    },
  ],
  accounts: [
    { id: 'hdfc', emoji: '🏦', name: 'HDFC Savings', spent: 41250, income: 105000 },
    { id: 'icici', emoji: '💳', name: 'ICICI Credit Card', spent: 18950, income: 4500 },
    { id: 'paytm', emoji: '👛', name: 'Paytm Wallet', spent: 5000, income: 2500 },
    { id: 'cash', emoji: '💵', name: 'Cash', spent: 4000, income: 0 },
  ],
  categories: [
    { name: 'Rent', amount: 25000 },
    { name: 'Food', amount: 18450 },
    { name: 'Shopping', amount: 9870 },
    { name: 'Bills & Utilities', amount: 6240 },
    { name: 'Transport', amount: 4320 },
    { name: 'Entertainment', amount: 3180 },
    { name: 'Health', amount: 2140 },
  ],
  daily: [
    26200, 1450, 2890, 980, 3420, 5240, 1870, 760, 2310, 4180, 1290, 3650, 4220, 1980,
    870, 2540, 1760, 1010, 2580,
  ],
  merchants: [
    { name: 'Swiggy', amount: 8940, count: 14 },
    { name: 'Amazon', amount: 7320, count: 5 },
    { name: 'Zomato', amount: 5610, count: 9 },
    { name: 'BigBasket', amount: 4870, count: 4 },
    { name: 'Uber', amount: 3180, count: 11 },
    { name: 'BookMyShow', amount: 1960, count: 2 },
  ],
  bills: [
    { id: 'airtel', name: 'Airtel Postpaid', dueLabel: '16 Dec', dueInDays: -3, amount: 799 },
    { id: 'hdfc-cc', name: 'HDFC Credit Card', dueLabel: '22 Dec', dueInDays: 3, amount: 18950 },
    { id: 'bescom', name: 'BESCOM Electricity', dueLabel: '24 Dec', dueInDays: 5, amount: 2840 },
    { id: 'lic', name: 'LIC Premium', dueLabel: '5 Jan', dueInDays: 17, amount: 6500 },
    { id: 'netflix', name: 'Netflix', dueLabel: '10 Jan', dueInDays: 22, amount: 649 },
  ],
  goals: [
    { id: 'emergency', emoji: '🛟', name: 'Emergency fund', saved: 142000, target: 300000 },
    { id: 'goa', emoji: '🏖️', name: 'Goa trip', saved: 18500, target: 60000 },
    { id: 'laptop', emoji: '💻', name: 'New laptop', saved: 52000, target: 90000 },
  ],
  biggestExpenses: [
    { id: 'e1', description: 'Flat rent, December', date: '1 Dec', account: 'HDFC Savings', category: 'Rent', amount: 25000 },
    { id: 'e2', description: 'Sony WH-1000XM5 headphones', date: '13 Dec', account: 'ICICI Credit Card', category: 'Shopping', amount: 4190 },
    { id: 'e3', description: 'BESCOM electricity bill', date: '6 Dec', account: 'HDFC Savings', category: 'Bills & Utilities', amount: 3120 },
    { id: 'e4', description: 'Weekend groceries, BigBasket', date: '10 Dec', account: 'Paytm Wallet', category: 'Food', amount: 2860 },
    { id: 'e5', description: 'Apollo Pharmacy', date: '5 Dec', account: 'Cash', category: 'Health', amount: 1640 },
  ],
}

export type Tone = 'danger' | 'warn' | 'info' | 'good'

export type Account = { id: string; emoji: string; name: string; spent: number; income: number }
export type Alert = { id: string; tone: Tone; title: string; detail: string }
export type Bill = { id: string; name: string; dueLabel: string; dueInDays: number; amount: number }
export type Goal = { id: string; emoji: string; name: string; saved: number; target: number }
export type Expense = {
  id: string
  description: string
  date: string
  account: string
  category: string
  amount: number
}

export type DashboardData = {
  period: { year: number; monthIndex: number; today: number }
  totals: { spent: number; income: number }
  previous: { spent: number; income: number }
  alerts: Alert[]
  accounts: Account[]
  categories: { name: string; amount: number }[]
  daily: number[]
  merchants: { name: string; amount: number; count: number }[]
  bills: Bill[]
  goals: Goal[]
  biggestExpenses: Expense[]
}
