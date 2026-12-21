export type QuotationSample = {
  name: string
  description: string
  items: { description: string; quantity: number; unitPrice: number; gstPercent: number }[]
}

const item = (description: string, quantity: number, unitPrice: number) => ({
  description, quantity, unitPrice, gstPercent: 18,
})

// Illustrative prices and tax rates. Every line remains editable in the builder.
export const quotationSamples: QuotationSample[] = [
  {
    name: '3 kW home rooftop',
    description: 'Small residential on-grid system',
    items: [
      item('550 W solar panel', 6, 10500),
      item('3 kW on-grid inverter', 1, 26000),
      item('Rooftop mounting structure', 1, 18000),
      item('Cabling and protection kit', 1, 11000),
      item('Installation and commissioning', 1, 14000),
    ],
  },
  {
    name: '5 kW home rooftop',
    description: 'Larger residential on-grid system',
    items: [
      item('550 W solar panel', 10, 10500),
      item('5 kW on-grid inverter', 1, 38000),
      item('Rooftop mounting structure', 1, 28000),
      item('Cabling and protection kit', 1, 15000),
      item('Installation and commissioning', 1, 21000),
    ],
  },
  {
    name: '10 kW hybrid rooftop',
    description: 'Hybrid system with battery storage',
    items: [
      item('550 W solar panel', 19, 10500),
      item('10 kW hybrid inverter', 1, 95000),
      item('5 kWh battery module', 2, 85000),
      item('Mounting structure and protection kit', 1, 65000),
      item('Installation and commissioning', 1, 40000),
    ],
  },
  {
    name: '20 kW commercial rooftop',
    description: 'On-grid system for a small business',
    items: [
      item('550 W solar panel', 37, 10000),
      item('20 kW on-grid inverter', 1, 125000),
      item('Commercial mounting structure', 1, 110000),
      item('AC/DC cabling and protection', 1, 55000),
      item('Installation and commissioning', 1, 75000),
    ],
  },
  {
    name: '50 kW commercial rooftop',
    description: 'Larger commercial rooftop installation',
    items: [
      item('550 W solar panel', 91, 9800),
      item('25 kW on-grid inverter', 2, 155000),
      item('Commercial mounting structure', 1, 245000),
      item('AC/DC cabling and protection', 1, 120000),
      item('Installation and commissioning', 1, 160000),
    ],
  },
]
