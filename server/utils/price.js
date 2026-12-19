export const isPayablePrice = (price) => {
  const paise = Math.round(price * 100)
  return Number.isSafeInteger(paise) && paise > 0 && price === paise / 100
}
