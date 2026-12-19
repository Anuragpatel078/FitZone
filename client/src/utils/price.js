export const isPayablePrice = (price) => {
  const paise = Math.round(price * 100)
  return Number.isSafeInteger(paise) && paise > 0 && price === paise / 100
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export const formatPrice = (price) => inr.format(price)
